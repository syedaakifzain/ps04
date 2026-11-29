import { v4 as uuidv4 } from 'uuid';
import { consentRepository } from '../repositories/consentRepository';
import { applicationRepository } from '../repositories/applicationRepository';
import { documentRepository } from '../repositories/documentRepository';
import { auditRepository } from '../repositories/auditRepository';
import { ConsentRequest, ConsentRecord, PROFILE_FIELD_KEYS, DOCUMENT_CATEGORIES } from '@unified-vault/shared';
import { HttpError } from '../utils/httpErrors';
import { config } from '../config';

const VALID_FIELD_SET = new Set<string>(PROFILE_FIELD_KEYS);
const VALID_CATEGORY_SET = new Set<string>(DOCUMENT_CATEGORIES.map((c) => c.key));

export class ConsentService {
  public createRequest(
    ownerId: string,
    applicationId: string,
    recipientId: string,
    purpose: string,
    requestedFields: string[],
    requestedDocumentCategories: string[],
    callbackUrl?: string | null
  ): ConsentRequest {
    const app = applicationRepository.findById(applicationId);
    if (!app || !app.enabled) {
      throw new HttpError(400, 'INVALID_APPLICATION', 'Application does not exist or has been disabled');
    }

    // Validate callbackUrl if provided: must match allowed origins from config
    if (callbackUrl) {
      let parsed: URL;
      try {
        parsed = new URL(callbackUrl);
      } catch {
        throw new HttpError(400, 'MALFORMED_CALLBACK_URL', 'Malformed callback URL');
      }

      const origin = parsed.origin;
      const isAllowed = config.allowedCallbackOrigins.includes(origin);
      if (!isAllowed) {
        throw new HttpError(400, 'INVALID_CALLBACK_URL', `Callback URL origin '${origin}' is not authorized.`);
      }
    }

    // Deduplicate requested fields & categories
    const sanitizedFields = Array.from(new Set(requestedFields.filter((f) => VALID_FIELD_SET.has(f))));
    const sanitizedCategories = Array.from(new Set(requestedDocumentCategories.filter((c) => VALID_CATEGORY_SET.has(c))));

    const requestId = uuidv4();
    const now = new Date().toISOString();

    const requestRecord: ConsentRequest = {
      id: requestId,
      owner_id: ownerId,
      application_id: app.id,
      recipient_id: recipientId,
      purpose,
      status: 'pending',
      callback_url: callbackUrl || null,
      created_at: now,
      updated_at: now,
      requested_fields: sanitizedFields,
      requested_document_categories: sanitizedCategories,
    };

    const created = consentRepository.createRequest(
      requestRecord,
      sanitizedFields,
      sanitizedCategories
    );

    auditRepository.log({
      id: uuidv4(),
      owner_id: ownerId,
      recipient_id: recipientId,
      application_id: app.id,
      event_type: 'consent_requested',
      resource_type: 'consent_request',
      resource_id: requestId,
      outcome: 'success',
      reason: `Recipient '${recipientId}' requested access for purpose: ${purpose}`,
      created_at: now,
    });

    return created;
  }

  public getRequest(requestId: string, currentUserId: string): ConsentRequest {
    const req = consentRepository.findRequestById(requestId);
    if (!req) {
      throw new HttpError(404, 'REQUEST_NOT_FOUND', 'Consent request not found');
    }

    // Phase 1.4: Redirect/claim flow. If the request was created in pending state
    // with synthetic demo owner or awaiting claim by the logged-in user, claim it now.
    if (req.status === 'pending' && req.owner_id !== currentUserId && req.recipient_id !== currentUserId) {
      consentRepository.updateRequestOwner(requestId, currentUserId);
      req.owner_id = currentUserId;
    }

    // Must be requested for current user or demo recipient
    if (req.owner_id !== currentUserId && req.recipient_id !== currentUserId) {
      throw new HttpError(403, 'ACCESS_DENIED', 'Unauthorized to view this consent request');
    }

    return req;
  }

  public getRequestPublic(requestId: string, recipientId?: string): ConsentRequest {
    const req = consentRepository.findRequestById(requestId);
    if (!req) {
      throw new HttpError(404, 'REQUEST_NOT_FOUND', 'Consent request not found');
    }

    // Scoped to recipient if specified (Phase 1.4)
    if (recipientId && req.recipient_id !== recipientId) {
      throw new HttpError(403, 'ACCESS_DENIED', 'This consent request was created by a different recipient');
    }

    return req;
  }

  public grantConsent(
    requestId: string,
    ownerId: string,
    selectedFields: string[],
    selectedDocumentIds: string[],
    expiresAt?: string | null,
    expiresInHours?: number | null
  ): ConsentRecord {
    const req = this.getRequest(requestId, ownerId);

    if (req.owner_id !== ownerId) {
      throw new HttpError(403, 'OWNER_MISMATCH', 'Only the identity owner can grant consent');
    }

    if (req.status !== 'pending') {
      throw new HttpError(400, 'INVALID_REQUEST_STATUS', `Cannot grant consent on request with status '${req.status}'`);
    }

    // Phase 1.6: Granted scope validation against shared allowlist and request scope
    const reqFieldsSet = new Set(req.requested_fields || []);
    const deduplicatedFields = Array.from(new Set(selectedFields));

    for (const field of deduplicatedFields) {
      if (!VALID_FIELD_SET.has(field)) {
        throw new HttpError(400, 'UNKNOWN_FIELD_KEY', `Field '${field}' is not a recognized profile field`);
      }
      if (!reqFieldsSet.has(field)) {
        throw new HttpError(400, 'FIELD_OUT_OF_SCOPE', `Field '${field}' was not requested in this consent request`);
      }
    }

    // Verify all selected document IDs actually belong to the owner and match requested categories
    const userDocs = documentRepository.findByOwnerId(ownerId);
    const userDocMap = new Map(userDocs.map((d) => [d.id, d]));
    const reqDocCategories = new Set(req.requested_document_categories || []);
    const deduplicatedDocIds = Array.from(new Set(selectedDocumentIds));

    for (const docId of deduplicatedDocIds) {
      const doc = userDocMap.get(docId);
      if (!doc) {
        throw new HttpError(403, 'DOCUMENT_OWNERSHIP_MISMATCH', `Document ID '${docId}' does not belong to the authenticated owner`);
      }
      if (!reqDocCategories.has(doc.category)) {
        throw new HttpError(400, 'DOCUMENT_CATEGORY_OUT_OF_SCOPE', `Document '${doc.display_name}' (${doc.category}) was not requested`);
      }
    }

    // Phase 1.3: Expiration validation (support expiresInHours or valid future expiresAt)
    let calculatedExpiresAt: string | null = null;
    const now = new Date();

    if (typeof expiresInHours === 'number') {
      if (expiresInHours <= 0 || expiresInHours > 720) {
        throw new HttpError(400, 'INVALID_EXPIRY', 'expires_in_hours must be a positive integer up to 720 hours (30 days)');
      }
      calculatedExpiresAt = new Date(now.getTime() + expiresInHours * 60 * 60 * 1000).toISOString();
    } else if (expiresAt) {
      const parsedDate = new Date(expiresAt);
      if (isNaN(parsedDate.getTime()) || parsedDate <= now) {
        throw new HttpError(400, 'INVALID_EXPIRY', 'expires_at must parse to a valid date and be in the future');
      }
      calculatedExpiresAt = parsedDate.toISOString();
    }

    const consentId = uuidv4();
    const nowIso = now.toISOString();

    const consent: ConsentRecord = {
      id: consentId,
      owner_id: ownerId,
      application_id: req.application_id,
      recipient_id: req.recipient_id,
      consent_request_id: req.id,
      purpose: req.purpose,
      status: 'active',
      granted_at: nowIso,
      expires_at: calculatedExpiresAt,
      revoked_at: null,
      created_at: nowIso,
      updated_at: nowIso,
      granted_fields: deduplicatedFields,
      granted_document_ids: deduplicatedDocIds,
    };

    const created = consentRepository.createConsent(consent, deduplicatedFields, deduplicatedDocIds);
    consentRepository.updateRequestStatus(requestId, 'granted');

    auditRepository.log({
      id: uuidv4(),
      owner_id: ownerId,
      recipient_id: req.recipient_id,
      application_id: req.application_id,
      consent_id: consentId,
      event_type: 'consent_granted',
      resource_type: 'consent',
      resource_id: consentId,
      outcome: 'success',
      reason: `User granted ${deduplicatedFields.length} fields and ${deduplicatedDocIds.length} documents`,
      created_at: nowIso,
    });

    return created;
  }

  public denyConsent(requestId: string, ownerId: string): void {
    const req = this.getRequest(requestId, ownerId);

    if (req.owner_id !== ownerId) {
      throw new HttpError(403, 'OWNER_MISMATCH', 'Only the identity owner can deny consent');
    }

    if (req.status !== 'pending') {
      throw new HttpError(400, 'INVALID_REQUEST_STATUS', `Cannot deny request with status '${req.status}'`);
    }

    consentRepository.updateRequestStatus(requestId, 'denied');

    auditRepository.log({
      id: uuidv4(),
      owner_id: ownerId,
      recipient_id: req.recipient_id,
      application_id: req.application_id,
      event_type: 'consent_denied',
      resource_type: 'consent_request',
      resource_id: requestId,
      outcome: 'denied',
      reason: 'User denied the consent request',
      created_at: new Date().toISOString(),
    });
  }

  public listConsents(ownerId: string): ConsentRecord[] {
    const list = consentRepository.findConsentsByOwner(ownerId);
    const now = new Date();

    // Check expiry
    return list.map((c) => {
      if (c.status === 'active' && c.expires_at) {
        if (new Date(c.expires_at) <= now) {
          return { ...c, status: 'expired' };
        }
      }
      return c;
    });
  }

  public getConsentByRequestId(requestId: string): ConsentRecord | undefined {
    return consentRepository.findConsentByRequestId(requestId);
  }

  public revokeConsent(
    consentId: string,
    ownerId: string,
    fieldsToRevoke?: string[],
    documentsToRevoke?: string[]
  ): { consent: ConsentRecord; allRevoked: boolean } {
    const consent = consentRepository.findConsentById(consentId);
    if (!consent) {
      throw new HttpError(404, 'CONSENT_NOT_FOUND', 'Consent record not found');
    }

    if (consent.owner_id !== ownerId) {
      throw new HttpError(403, 'ACCESS_DENIED', 'Unauthorized to revoke this consent');
    }

    // Phase 2.4: Reject if already revoked
    if (consent.status === 'revoked') {
      throw new HttpError(409, 'ALREADY_REVOKED', 'Consent record is already revoked');
    }

    const hasGranularRevocation =
      (fieldsToRevoke && fieldsToRevoke.length > 0) ||
      (documentsToRevoke && documentsToRevoke.length > 0);

    if (hasGranularRevocation) {
      const result = consentRepository.revokeSpecificScopes(
        consentId,
        ownerId,
        fieldsToRevoke || [],
        documentsToRevoke || []
      );

      if (!result) {
        throw new HttpError(500, 'REVOCATION_FAILED', 'Failed to update consent scopes');
      }

      auditRepository.log({
        id: uuidv4(),
        owner_id: ownerId,
        recipient_id: consent.recipient_id,
        application_id: consent.application_id,
        consent_id: consentId,
        event_type: 'consent_revoked',
        resource_type: 'consent_scope',
        resource_id: consentId,
        outcome: 'success',
        reason: `User revoked specific scopes: ${[
          ...(fieldsToRevoke || []).map((f) => `field:${f}`),
          ...(documentsToRevoke || []).map((d) => `doc:${d}`),
        ].join(', ')}`,
        created_at: new Date().toISOString(),
      });

      return result;
    }

    const success = consentRepository.revokeConsent(consentId, ownerId);
    if (success) {
      auditRepository.log({
        id: uuidv4(),
        owner_id: ownerId,
        recipient_id: consent.recipient_id,
        application_id: consent.application_id,
        consent_id: consentId,
        event_type: 'consent_revoked',
        resource_type: 'consent',
        resource_id: consentId,
        outcome: 'success',
        reason: 'User revoked platform consent access entirely',
        created_at: new Date().toISOString(),
      });
    }

    const updated = consentRepository.findConsentById(consentId)!;
    return { consent: updated, allRevoked: true };
  }
}

export const consentService = new ConsentService();
