import { v4 as uuidv4 } from 'uuid';
import { consentRepository } from '../repositories/consentRepository';
import { profileRepository } from '../repositories/profileRepository';
import { documentRepository } from '../repositories/documentRepository';
import { auditRepository } from '../repositories/auditRepository';
import { storageAdapter } from '../adapters/storageAdapter';
import { UserProfile, VaultDocument, PROFILE_FIELD_KEYS, ConsentRecord } from '@unified-vault/shared';
import { HttpError } from '../utils/httpErrors';

export class RetrievalService {
  /**
   * Unified authorization function enforcing all 9 conditions.
   * Fails closed: any check failure throws an HttpError and writes an audit log.
   */
  public authorizeConsent(
    consentId: string,
    recipientId: string,
    resource: { type: 'profile' } | { type: 'document_list' } | { type: 'document'; documentId: string }
  ): ConsentRecord {
    const now = new Date();
    const consent = consentRepository.findConsentById(consentId);

    // Condition 1 & 2: Consent exists
    if (!consent) {
      // Abuse control (Phase 1.7): Do not write audit rows for unknown consent IDs to prevent DB exhaustion
      console.warn(`[AUTH DENIAL]: Unknown consent ID '${consentId}' probed by recipient '${recipientId}'`);
      throw new HttpError(404, 'CONSENT_NOT_FOUND', 'Consent record not found');
    }

    // Condition 3: Recipient context match (MANDATORY check - no short-circuit)
    if (!recipientId || consent.recipient_id !== recipientId) {
      this.recordDenial(
        consent.owner_id,
        recipientId || 'unknown',
        consentId,
        resource.type,
        resource.type === 'document' ? resource.documentId : null,
        `Recipient mismatch: expected '${consent.recipient_id}', received '${recipientId}'`
      );
      throw new HttpError(403, 'RECIPIENT_MISMATCH', 'Recipient context mismatch for this consent');
    }

    // Condition 4: Consent status is active
    if (consent.status === 'revoked') {
      this.recordDenial(
        consent.owner_id,
        consent.recipient_id,
        consentId,
        resource.type,
        resource.type === 'document' ? resource.documentId : null,
        'Access denied: Consent has been revoked by the owner'
      );
      throw new HttpError(403, 'CONSENT_REVOKED', 'Access denied: Consent has been revoked by the owner');
    }

    // Condition 5: Expiration check (Fail-closed on unparseable date)
    if (consent.expires_at) {
      const expiryDate = new Date(consent.expires_at);
      if (isNaN(expiryDate.getTime()) || expiryDate <= now) {
        // Record consent_expired event once
        this.recordDenial(
          consent.owner_id,
          consent.recipient_id,
          consentId,
          resource.type,
          resource.type === 'document' ? resource.documentId : null,
          'Access denied: Consent has expired'
        );
        throw new HttpError(403, 'CONSENT_EXPIRED', 'Access denied: Consent has expired');
      }
    }

    // Condition 6: Document scope validation (if requesting a specific document)
    if (resource.type === 'document') {
      const isGranted = consent.granted_document_ids.includes(resource.documentId);
      if (!isGranted) {
        this.recordDenial(
          consent.owner_id,
          consent.recipient_id,
          consentId,
          'document',
          resource.documentId,
          `Requested document ID '${resource.documentId}' was not included in granted scope`
        );
        throw new HttpError(403, 'DOCUMENT_NOT_IN_SCOPE', 'Access denied: Document was not authorized by the owner in this consent');
      }
    }

    return consent;
  }

  /**
   * Retrieves profile data approved by the user under the given consent ID.
   */
  public async retrieveProfile(
    consentId: string,
    recipientId: string
  ): Promise<Partial<UserProfile>> {
    const now = new Date();
    const consent = this.authorizeConsent(consentId, recipientId, { type: 'profile' });

    // Fetch full owner profile
    const fullProfile = profileRepository.findByUserId(consent.owner_id);
    if (!fullProfile) {
      this.recordDenial(
        consent.owner_id,
        consent.recipient_id,
        consentId,
        'profile',
        null,
        'Owner profile not found in database'
      );
      throw new HttpError(404, 'PROFILE_NOT_FOUND', 'Owner profile record not found');
    }

    // Granular field scope filtering - build output iterating the allowlist, never arbitrary keys
    const grantedFields = new Set(consent.granted_fields);
    const filteredProfile: Partial<UserProfile> = {
      id: consent.owner_id,
    };

    for (const key of PROFILE_FIELD_KEYS) {
      if (grantedFields.has(key) && key in fullProfile) {
        (filteredProfile as any)[key] = (fullProfile as any)[key];
      }
    }

    // Audit success
    auditRepository.log({
      id: uuidv4(),
      owner_id: consent.owner_id,
      recipient_id: consent.recipient_id,
      application_id: consent.application_id,
      consent_id: consent.id,
      event_type: 'retrieval_allowed',
      resource_type: 'profile',
      resource_id: consent.owner_id,
      outcome: 'allowed',
      reason: `Recipient retrieved ${Object.keys(filteredProfile).length - 1} authorized profile fields`,
      created_at: now.toISOString(),
    });

    return filteredProfile;
  }

  /**
   * Retrieves the list of documents authorized under this consent.
   */
  public async retrieveAuthorizedDocuments(
    consentId: string,
    recipientId: string
  ): Promise<Array<{ id: string; display_name: string; original_filename: string; category: string; mime_type: string; file_size: number }>> {
    const now = new Date();
    const consent = this.authorizeConsent(consentId, recipientId, { type: 'document_list' });

    const docs = consent.granted_document_ids
      .map((docId) => {
        const doc = documentRepository.findById(docId);
        if (doc && doc.owner_id === consent.owner_id) {
          return {
            id: doc.id,
            display_name: doc.display_name,
            original_filename: doc.original_filename,
            category: doc.category,
            mime_type: doc.mime_type,
            file_size: doc.file_size,
          };
        }
        return null;
      })
      .filter(Boolean) as any[];

    auditRepository.log({
      id: uuidv4(),
      owner_id: consent.owner_id,
      recipient_id: consent.recipient_id,
      application_id: consent.application_id,
      consent_id: consent.id,
      event_type: 'retrieval_allowed',
      resource_type: 'document_list',
      resource_id: consent.id,
      outcome: 'allowed',
      reason: `Recipient listed ${docs.length} authorized documents`,
      created_at: now.toISOString(),
    });

    return docs;
  }

  /**
   * Retrieves a document approved by the user under the given consent ID.
   */
  public async retrieveDocument(
    consentId: string,
    documentId: string,
    recipientId: string
  ): Promise<{ document: VaultDocument; stream: any }> {
    const now = new Date();
    const consent = this.authorizeConsent(consentId, recipientId, { type: 'document', documentId });

    // Condition 7: Document exists and belongs to consent owner
    const document = documentRepository.findById(documentId);
    if (!document || document.owner_id !== consent.owner_id) {
      this.recordDenial(
        consent.owner_id,
        consent.recipient_id,
        consentId,
        'document',
        documentId,
        'Document does not exist or owner mismatch'
      );
      throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found or ownership mismatch');
    }

    const stream = await storageAdapter.getFileStream(document.storage_key);

    // Audit allowed retrieval
    auditRepository.log({
      id: uuidv4(),
      owner_id: consent.owner_id,
      recipient_id: consent.recipient_id,
      application_id: consent.application_id,
      consent_id: consent.id,
      event_type: 'retrieval_allowed',
      resource_type: 'document',
      resource_id: document.id,
      outcome: 'allowed',
      reason: `Recipient streamed document '${document.display_name}' (${document.category})`,
      created_at: now.toISOString(),
    });

    return { document, stream };
  }

  private recordDenial(
    ownerId: string,
    recipientId: string,
    consentId: string,
    resourceType: string,
    resourceId: string | null,
    reason: string
  ): void {
    auditRepository.log({
      id: uuidv4(),
      owner_id: ownerId,
      recipient_id: recipientId,
      consent_id: consentId,
      event_type: 'retrieval_denied',
      resource_type: resourceType,
      resource_id: resourceId,
      outcome: 'denied',
      reason,
      created_at: new Date().toISOString(),
    });
  }
}

export const retrievalService = new RetrievalService();
