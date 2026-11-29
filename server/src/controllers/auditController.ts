import { Response, NextFunction } from 'express';
import { auditService } from '../services/auditService';
import { AuthenticatedRequest } from '../types';

export class AuditController {
  public list(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
    try {
      const limit = Math.min(Math.max(parseInt((req.query.limit as string) || '50', 10), 1), 100);
      const offset = Math.max(parseInt((req.query.offset as string) || '0', 10), 0);

      const { logs, total } = auditService.getLogs(req.user!.id, limit, offset);
      res.status(200).json({
        data: { logs, total, limit, offset },
      });
    } catch (err) {
      next(err);
    }
  }
}

export const auditController = new AuditController();
