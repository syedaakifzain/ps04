import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import request from 'supertest';
import fs from 'fs';
import path from 'path';
import os from 'os';

// Setup isolated temp environment BEFORE importing app and config
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'uiv-sec-test-'));
const tempDbDir = path.join(tempDir, 'data');
const tempStorageDir = path.join(tempDir, 'storage');
fs.mkdirSync(tempDbDir, { recursive: true });
fs.mkdirSync(tempStorageDir, { recursive: true });

process.env.DATA_DIR = tempDbDir;
process.env.STORAGE_DIR = tempStorageDir;
process.env.JWT_SECRET = 'test-security-secret-key-32-bytes-long!';
process.env.NODE_ENV = 'test';

import { app } from '../app';

describe('FS-PS04 HTTP Security & Boundary Hardening Tests', () => {
  let userToken: string;
  let userId: string;
  let documentId: string;
  let consentId: string;
  const recipientId = 'state-merit-scholarship';
  const recipientKey = 'demo-recipient-key-state-merit-2026';

  after(() => {
    try {
      const { dbAdapter } = require('../adapters/databaseAdapter');
      dbAdapter.flushSync();
    } catch {}
    // Keep directory or schedule cleanup after process exit so process.on('exit') can flush safely
    setTimeout(() => {
      try {
        fs.rmSync(tempDir, { recursive: true, force: true });
      } catch {}
    }, 1000).unref();
  });

  it('1. Recipient Auth Failure: rejects missing or invalid recipient credentials with 401', async () => {
    // Missing credentials
    const resNoHeaders = await request(app)
      .post('/api/consent-requests')
      .send({
        application_id: 'a1111111-1111-1111-1111-111111111111',
        owner_id: 'u1111111-1111-1111-1111-111111111111',
        purpose: 'Test unauthorized access',
      });
    assert.strictEqual(resNoHeaders.status, 401);
    assert.strictEqual(resNoHeaders.body.error?.code, 'RECIPIENT_UNAUTHENTICATED');

    // Invalid secret key
    const resBadKey = await request(app)
      .post('/api/consent-requests')
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', 'wrong-invalid-secret-key')
      .send({
        application_id: 'a1111111-1111-1111-1111-111111111111',
        owner_id: 'u1111111-1111-1111-1111-111111111111',
        purpose: 'Test bad key',
      });
    assert.strictEqual(resBadKey.status, 401);
    assert.strictEqual(resBadKey.body.error?.code, 'RECIPIENT_UNAUTHENTICATED');
  });

  it('2. Setup Test User and Upload Document', async () => {
    // Register
    const regRes = await request(app)
      .post('/api/auth/register')
      .send({
        email: 'security.student@example.edu',
        password: 'Password2026!',
        full_name: 'Security Test Student',
      });
    assert.strictEqual(regRes.status, 201);
    userToken = regRes.body.data.token;
    userId = regRes.body.data.user.id;

    // Upload Document
    const dummyPdf = Buffer.from('%PDF-1.4\n% Test File\n%%EOF');
    const uploadRes = await request(app)
      .post('/api/documents')
      .set('Authorization', `Bearer ${userToken}`)
      .field('category', 'transcript')
      .field('display_name', 'Student Marks Card')
      .attach('file', dummyPdf, 'marks.pdf');

    assert.strictEqual(uploadRes.status, 201);
    documentId = uploadRes.body.data.document.id;
    assert.ok(documentId);
  });

  it('3. Callback Origin Allowlist: blocks open redirect attempt', async () => {
    const res = await request(app)
      .post('/api/consent-requests')
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', recipientKey)
      .send({
        application_id: 'a1111111-1111-1111-1111-111111111111',
        owner_id: userId,
        purpose: 'Academic validation',
        requested_fields: ['full_name', 'email'],
        callback_url: 'https://evil-phishing-site.example.com/steal-token',
      });

    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.body.error?.code, 'INVALID_CALLBACK_URL');
  });

  it('4. Expiry Validation: rejects past or invalid expiration on consent grant', async () => {
    // Create valid request
    const reqRes = await request(app)
      .post('/api/consent-requests')
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', recipientKey)
      .send({
        application_id: 'a1111111-1111-1111-1111-111111111111',
        owner_id: userId,
        purpose: 'Academic verification',
        requested_fields: ['full_name', 'email'],
        requested_document_categories: ['transcript'],
        callback_url: 'http://localhost:5175/',
      });
    assert.strictEqual(reqRes.status, 201);
    const requestId = reqRes.body.data.request.id;

    // Try granting with past date
    const pastDate = new Date(Date.now() - 3600 * 1000).toISOString();
    const grantRes = await request(app)
      .post(`/api/consent-requests/${requestId}/grant`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        selected_fields: ['full_name'],
        selected_document_ids: [documentId],
        expires_at: pastDate,
      });

    assert.strictEqual(grantRes.status, 400);
    assert.strictEqual(grantRes.body.error?.code, 'INVALID_EXPIRY');
  });

  it('5. Granular Grant & Scoped Retrieval: enforces scope and recipient separation', async () => {
    // Create request
    const reqRes = await request(app)
      .post('/api/consent-requests')
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', recipientKey)
      .send({
        application_id: 'a1111111-1111-1111-1111-111111111111',
        owner_id: userId,
        purpose: 'Verification',
        requested_fields: ['full_name', 'email', 'phone'],
        requested_document_categories: ['transcript'],
        callback_url: 'http://localhost:5175/',
      });
    const requestId = reqRes.body.data.request.id;

    // Grant partial scope (only full_name, omitting phone)
    const grantRes = await request(app)
      .post(`/api/consent-requests/${requestId}/grant`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({
        selected_fields: ['full_name', 'email'],
        selected_document_ids: [documentId],
        expires_in_hours: 24,
      });

    assert.strictEqual(grantRes.status, 200);
    consentId = grantRes.body.data.consent.id;

    // Retrieve Profile as Authorized Recipient
    const profileRes = await request(app)
      .get(`/api/third-party/consents/${consentId}/profile`)
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', recipientKey);

    assert.strictEqual(profileRes.status, 200);
    assert.strictEqual(profileRes.body.data.profile.full_name, 'Security Test Student');
    assert.strictEqual(profileRes.body.data.profile.phone, undefined); // Scoped out!

    // Retrieve using different recipient credentials -> Must deny 403
    const apexRecipientKey = 'demo-recipient-key-apex-fintech-2026';
    const crossTenantRes = await request(app)
      .get(`/api/third-party/consents/${consentId}/profile`)
      .set('x-recipient-id', 'apex-financial-technologies')
      .set('x-recipient-key', apexRecipientKey);

    assert.strictEqual(crossTenantRes.status, 403);
    assert.strictEqual(crossTenantRes.body.error?.code, 'RECIPIENT_MISMATCH');
  });

  it('6. Revocation: immediate real 403 denial and prevention of double-revocation', async () => {
    // Revoke via POST /api/consents/:id/revoke
    const revokeRes = await request(app)
      .post(`/api/consents/${consentId}/revoke`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.strictEqual(revokeRes.status, 200);

    // Double-revocation attempt -> 409
    const doubleRevokeRes = await request(app)
      .post(`/api/consents/${consentId}/revoke`)
      .set('Authorization', `Bearer ${userToken}`);
    assert.strictEqual(doubleRevokeRes.status, 409);
    assert.strictEqual(doubleRevokeRes.body.error?.code, 'ALREADY_REVOKED');

    // Subsequent retrieval attempt -> 403 CONSENT_REVOKED
    const deniedRes = await request(app)
      .get(`/api/third-party/consents/${consentId}/profile`)
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', recipientKey);

    assert.strictEqual(deniedRes.status, 403);
    assert.strictEqual(deniedRes.body.error?.code, 'CONSENT_REVOKED');

    // Document retrieval attempt -> 403 CONSENT_REVOKED
    const docDeniedRes = await request(app)
      .get(`/api/third-party/consents/${consentId}/documents/${documentId}`)
      .set('x-recipient-id', recipientId)
      .set('x-recipient-key', recipientKey);

    assert.strictEqual(docDeniedRes.status, 403);
    assert.strictEqual(docDeniedRes.body.error?.code, 'CONSENT_REVOKED');
  });
});
