# Security Architecture & Threat Model — FS-PS04

## 1. Zero-Trust Principles
- **No Client Trust**: Never trust client-supplied owner IDs, document IDs, or scopes. Consent tokens and return redirects are treated as unverified hints until verified against backend state.
- **Backend Authorization Enforcement**: All authorization decisions are strictly evaluated server-side in `authorizeConsent(consentId, recipientId, resource)` in `server/src/services/retrievalService.ts`.
- **Least-Privilege Scoping**: Third parties can only read fields and document categories explicitly granted by the resource owner. Fields are extracted by strictly iterating the server's allowlist (`PROFILE_FIELD_KEYS`), preventing prototype pollution and attribute leakage.
- **Private Opaque Storage**: Uploaded files are stored outside web roots under UUID filenames (`vault_storage/<uuid>.<ext>`), where extensions are derived solely from verified MIME types and magic byte headers.

## 2. Authentication & Authorization Boundaries
1. **User Authentication**:
   - Pinned JWTs using `HS256`, explicit `iss` (`unified-identity-vault`), `aud` (`uiv-client`), and shortened 8-hour lifetime.
   - Protection against user-enumeration timing attacks via constant-time dummy bcrypt hashing on non-existent accounts.
2. **Recipient Authentication**:
   - Third-party portals authenticate using header pairs `x-recipient-id` and `x-recipient-key`.
   - Keys are compared using `crypto.timingSafeEqual` against registered recipient hashes.
   - Unauthorized requests return 401 `RECIPIENT_UNAUTHENTICATED` and are logged in audit trails.
3. **Consent Request & Ownership Binding**:
   - `POST /api/consent-requests` requires recipient authentication and owner identification.
   - Users review consent on the sovereign vault domain (`/app/consent-requests/:id`).
   - Callback redirects are validated against `ALLOWED_CALLBACK_ORIGINS`.
   - The redirect returns only `request_id` and `status` to the third party; `consent_id` is never transmitted in browser query parameters.

## 3. Threat Matrix & Mitigations
| Threat Vector | Severity | Mitigation Implemented |
|---|---|---|
| IDOR on Documents & Profiles | Critical | Unified `authorizeConsent` enforces recipient ID match, active status, unexpired timestamp, scope inclusion, and owner document ownership. |
| Stale Revocation Caching | High | Immediate status check on each retrieval; revocation transitions status to `revoked` and logs immutable audit trails. Subsequent retrievals return 403 `CONSENT_REVOKED`. |
| Double Revocation Tampering | Medium | Server rejects duplicate revocations with 409 `ALREADY_REVOKED`. |
| Arbitrary / Malicious Uploads | High | MIME validation against `DOCUMENT_CATEGORIES`, magic byte header verification, sanitized UTF-8 filenames (max 120 chars, control chars stripped), and extension derived from verified MIME. |
| Open Redirects | Medium | Server validates `callback_url` against `config.allowedCallbackOrigins`. Client ignores arbitrary query param redirects. |
| API Exhaustion / Brute Force | Medium | Helmet CSP policies + `express-rate-limit` on `/auth/*` and `/third-party/*`. Audit logging suppressed for unknown consent IDs to prevent DB exhaustion. |
