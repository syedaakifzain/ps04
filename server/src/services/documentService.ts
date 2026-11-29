import { v4 as uuidv4 } from 'uuid';
import { documentRepository } from '../repositories/documentRepository';
import { consentRepository } from '../repositories/consentRepository';
import { auditRepository } from '../repositories/auditRepository';
import { storageAdapter } from '../adapters/storageAdapter';
import {
  VaultDocument,
  DocumentCategory,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  DOCUMENT_CATEGORIES,
} from '@unified-vault/shared';
import { HttpError } from '../utils/httpErrors';

const VALID_CATEGORIES = new Set<string>(DOCUMENT_CATEGORIES.map((c) => c.key));

export class DocumentService {
  public async uploadDocument(
    ownerId: string,
    file: Express.Multer.File,
    category: DocumentCategory,
    displayName?: string
  ): Promise<VaultDocument> {
    if (!file) {
      throw new HttpError(400, 'FILE_REQUIRED', 'No file was uploaded');
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      throw new HttpError(413, 'FILE_TOO_LARGE', 'File size exceeds maximum allowed limit of 10 MB');
    }

    // Phase 2.3: Validate category against DOCUMENT_CATEGORIES keys
    if (!VALID_CATEGORIES.has(category)) {
      throw new HttpError(400, 'INVALID_CATEGORY', `Unknown document category: '${category}'`);
    }

    // MIME type check
    if (!ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new HttpError(400, 'INVALID_MIME_TYPE', `File type '${file.mimetype}' is not permitted. Allowed: PDF, PNG, JPG`);
    }

    // Magic bytes verification
    this.verifyMagicBytes(file.buffer, file.mimetype);

    // Phase 2.3: Derive storage extension ONLY from the verified MIME type
    const ext = this.getExtensionFromMime(file.mimetype);
    const docId = uuidv4();
    const storageKey = `${docId}${ext}`;

    await storageAdapter.saveFile(storageKey, file.buffer);

    // Phase 2.3: Clean and normalize original_filename (Latin-1 to UTF-8, strip control chars, cap 120)
    let rawFilename = file.originalname || 'document';
    try {
      rawFilename = Buffer.from(rawFilename, 'latin1').toString('utf8');
    } catch {
      // keep raw
    }
    const cleanFilename = rawFilename
      .replace(/[\x00-\x1F\x7F]/g, '')
      .trim()
      .slice(0, 120) || 'document';

    const now = new Date().toISOString();
    const docRecord: VaultDocument = {
      id: docId,
      owner_id: ownerId,
      category,
      display_name: displayName?.trim() || cleanFilename,
      original_filename: cleanFilename,
      mime_type: file.mimetype,
      file_size: file.size,
      storage_key: storageKey,
      created_at: now,
      updated_at: now,
    };

    return documentRepository.create(docRecord);
  }

  public listDocuments(ownerId: string): VaultDocument[] {
    return documentRepository.findByOwnerId(ownerId);
  }

  public getDocument(id: string, ownerId: string): VaultDocument {
    const doc = documentRepository.findByIdAndOwner(id, ownerId);
    if (!doc) {
      throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document not found or access denied');
    }
    return doc;
  }

  public async getDocumentStream(id: string, ownerId: string): Promise<{ document: VaultDocument; stream: any }> {
    const document = this.getDocument(id, ownerId);
    const stream = await storageAdapter.getFileStream(document.storage_key);
    return { document, stream };
  }

  public async deleteDocument(id: string, ownerId: string): Promise<void> {
    const document = this.getDocument(id, ownerId);

    // Phase 2.3: Remove metadata and consent scopes first
    const consents = consentRepository.findConsentsByOwner(ownerId);
    for (const consent of consents) {
      if (consent.granted_document_ids && consent.granted_document_ids.includes(id)) {
        consentRepository.revokeSpecificScopes(consent.id, ownerId, [], [id]);
      }
    }

    documentRepository.delete(id, ownerId);

    // Audit deletion event
    auditRepository.log({
      id: uuidv4(),
      owner_id: ownerId,
      recipient_id: 'sovereign-vault',
      consent_id: null,
      event_type: 'consent_revoked',
      resource_type: 'document',
      resource_id: id,
      outcome: 'success',
      reason: `Document '${document.display_name}' deleted and purged from all consent scopes`,
      created_at: new Date().toISOString(),
    });

    // Phase 2.3: Delete file from storage with safe failure logging
    try {
      await storageAdapter.deleteFile(document.storage_key);
    } catch (err) {
      console.warn(`[STORAGE WARN]: Failed to delete storage file ${document.storage_key}`, err);
    }
  }

  private verifyMagicBytes(buffer: Buffer, mime: string): void {
    if (buffer.length < 4) {
      throw new HttpError(400, 'INVALID_FILE', 'Corrupted or empty file buffer');
    }

    if (mime === 'application/pdf') {
      const pdfMagic = buffer.toString('utf8', 0, 4);
      if (pdfMagic !== '%PDF') {
        throw new HttpError(400, 'MAGIC_BYTE_MISMATCH', 'File contents do not match PDF specification');
      }
    } else if (mime === 'image/png') {
      if (buffer[0] !== 0x89 || buffer[1] !== 0x50 || buffer[2] !== 0x4e || buffer[3] !== 0x47) {
        throw new HttpError(400, 'MAGIC_BYTE_MISMATCH', 'File contents do not match PNG specification');
      }
    } else if (mime === 'image/jpeg' || mime === 'image/jpg') {
      if (buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
        throw new HttpError(400, 'MAGIC_BYTE_MISMATCH', 'File contents do not match JPEG specification');
      }
    }
  }

  private getExtensionFromMime(mime: string): string {
    switch (mime) {
      case 'application/pdf':
        return '.pdf';
      case 'image/png':
        return '.png';
      case 'image/jpeg':
      case 'image/jpg':
        return '.jpg';
      default:
        return '.dat';
    }
  }
}

export const documentService = new DocumentService();
