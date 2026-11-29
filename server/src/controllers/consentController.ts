import { Request, Response, NextFunction } from 'express';
import { consentService } from '../services/consentService';
import { AuthenticatedRequest } from '../types';
import { RecipientAuthenticatedRequest } from '../middleware/recipientAuth';
import { HttpError } from '../utils/httpErrors';

export class ConsentController {
  public createRequest(req: RecipientAuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { application_id, purpose, requested_fields, requested_document_categories, callback_url, owner_id } = req.body;
      const recipientId = req.recipient ? req.recipient.id : (req.body.recipient_id || req.headers['x-recipient-id']);

      if (!application_id || !recipientId || !purpose) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'application_id, recipient_id, and purpose are required');
      }

      // Explicit owner identification required: no hardcoded fallback
      const targetOwnerId = owner_id || (req as any).user?.id;
      if (!targetOwnerId) {
        throw new HttpError(400, 'MISSING_OWNER_ID', 'owner_id must be explicitly provided in request body or via authenticated user session');
      }

      const request = consentService.createRequest(
        targetOwnerId,
        application_id,
        recipientId,
        purpose,
        requested_fields || [],
        requested_document_categories || [],
        callback_url
      );

      res.status(201).json({
        data: { request },
      });
    } catch (err) {
      next(err);
    }
  }

  public getRequestStatus(req: RecipientAuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { id } = req.params;
      const recipientId = req.recipient ? req.recipient.id : (req.headers['x-recipient-id'] as string);

      const request = consentService.getRequestPublic(id, recipientId);
      
      // If granted, also look up the corresponding active consent ID
      let consentId: string | null = null;
      if (request.status === 'granted') {
        const consent = consentService.getConsentByRequestId(id);
        if (consent && consent.status === 'active') {
          consentId = consent.id;
        }
      }

      res.status(200).json({
        data: {
          request_id: request.id,
          status: request.status,
          recipient_id: request.recipient_id,
          application_id: request.application_id,
          consent_id: consentId,
          callback_url: request.callback_url,
          updated_at: request.updated_at,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  public getRequest(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { id } = req.params;
      const request = consentService.getRequest(id, req.user!.id);
      res.status(200).json({
        data: { request },
      });
    } catch (err) {
      next(err);
    }
  }

  public grant(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { id } = req.params;
      const { selected_fields, selected_document_ids, expires_at, expires_in_hours } = req.body;

      const consent = consentService.grantConsent(
        id,
        req.user!.id,
        selected_fields || [],
        selected_document_ids || [],
        expires_at,
        expires_in_hours
      );

      res.status(200).json({
        data: { consent },
      });
    } catch (err) {
      next(err);
    }
  }

  public deny(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { id } = req.params;
      consentService.denyConsent(id, req.user!.id);
      res.status(200).json({
        data: { success: true, message: 'Consent request denied' },
      });
    } catch (err) {
      next(err);
    }
  }

  public listConsents(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const consents = consentService.listConsents(req.user!.id);
      res.status(200).json({
        data: { consents },
      });
    } catch (err) {
      next(err);
    }
  }

  public revoke(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const { id } = req.params;
      const { revoke_fields, revoke_document_ids } = req.body || {};
      const result = consentService.revokeConsent(
        id,
        req.user!.id,
        revoke_fields,
        revoke_document_ids
      );
      res.status(200).json({
        data: {
          success: true,
          message: result.allRevoked
            ? 'Consent successfully and fully revoked'
            : 'Selected scopes successfully revoked',
          consent: result.consent,
          all_revoked: result.allRevoked,
        },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const consentController = new ConsentController();
