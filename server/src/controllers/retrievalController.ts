import { Request, Response, NextFunction } from 'express';
import { retrievalService } from '../services/retrievalService';

export class RetrievalController {
  public async getAuthorizedProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { consentId } = req.params;
      const recipientId = req.headers['x-recipient-id'] as string;

      const profile = await retrievalService.retrieveProfile(consentId, recipientId);
      res.status(200).json({
        data: { profile },
      });
    } catch (err) {
      next(err);
    }
  }

  public async getAuthorizedDocumentsList(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { consentId } = req.params;
      const recipientId = req.headers['x-recipient-id'] as string;

      const documents = await retrievalService.retrieveAuthorizedDocuments(consentId, recipientId);
      res.status(200).json({
        data: { documents },
      });
    } catch (err) {
      next(err);
    }
  }

  public async getAuthorizedDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { consentId, documentId } = req.params;
      const recipientId = req.headers['x-recipient-id'] as string;

      const { document, stream } = await retrievalService.retrieveDocument(consentId, documentId, recipientId);

      // Phase 1.7 & 2.3: Security headers and safe disposition
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Content-Type', document.mime_type);

      const isViewable = document.mime_type === 'application/pdf' || document.mime_type.startsWith('image/');
      const dispositionType = isViewable ? 'inline' : 'attachment';

      // RFC 5987 filename sanitization
      const asciiFallback = document.original_filename.replace(/[^\x20-\x7E]/g, '_');
      const encodedFilename = encodeURIComponent(document.original_filename);
      res.setHeader(
        'Content-Disposition',
        `${dispositionType}; filename="${asciiFallback}"; filename*=UTF-8''${encodedFilename}`
      );

      // Handle stream errors before piping
      stream.on('error', (streamErr: any) => {
        next(streamErr);
      });

      stream.pipe(res);
    } catch (err) {
      next(err);
    }
  }
}

export const retrievalController = new RetrievalController();
