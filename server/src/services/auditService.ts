import { auditRepository } from '../repositories/auditRepository';
import { AccessLogEntry } from '@unified-vault/shared';

export class AuditService {
  public getLogs(ownerId: string, limit = 50, offset = 0): { logs: AccessLogEntry[]; total: number } {
    const { entries, total } = auditRepository.findByOwnerId(ownerId, limit, offset);
    return { logs: entries, total };
  }
}

export const auditService = new AuditService();
