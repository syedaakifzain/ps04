import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';

export interface RecipientAuthenticatedRequest extends Request {
  recipient?: {
    id: string;
    name: string;
  };
}

export function authenticateRecipient(
  req: RecipientAuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const recipientId = (req.headers['x-recipient-id'] as string) || '';
  const recipientKey = (req.headers['x-recipient-key'] as string) || '';

  if (!recipientId || !recipientKey) {
    res.status(401).json({
      error: {
        code: 'RECIPIENT_UNAUTHENTICATED',
        message: 'Missing x-recipient-id or x-recipient-key header',
      },
    });
    return;
  }

  const recipientConfig = config.recipients.find((r) => r.id === recipientId);
  if (!recipientConfig) {
    res.status(401).json({
      error: {
        code: 'RECIPIENT_UNAUTHENTICATED',
        message: 'Unknown recipient ID or credentials invalid',
      },
    });
    return;
  }

  // Constant-time key comparison to prevent timing attacks
  const keyBuffer = Buffer.from(recipientKey);
  const secretBuffer = Buffer.from(recipientConfig.secret);

  if (
    keyBuffer.length !== secretBuffer.length ||
    !crypto.timingSafeEqual(keyBuffer, secretBuffer)
  ) {
    res.status(401).json({
      error: {
        code: 'RECIPIENT_UNAUTHENTICATED',
        message: 'Invalid recipient authorization key',
      },
    });
    return;
  }

  req.recipient = {
    id: recipientConfig.id,
    name: recipientConfig.name,
  };

  next();
}
