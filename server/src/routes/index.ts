import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { config } from '../config';
import { authenticate } from '../middleware/authenticate';
import { authenticateRecipient } from '../middleware/recipientAuth';
import { authController } from '../controllers/authController';
import { profileController } from '../controllers/profileController';
import { documentController } from '../controllers/documentController';
import { applicationController } from '../controllers/applicationController';
import { consentController } from '../controllers/consentController';
import { retrievalController } from '../controllers/retrievalController';
import { auditController } from '../controllers/auditController';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
});

export const apiRouter = Router();

// Health
apiRouter.get('/health', (_req, res) => {
  let dbStatus = 'ok';
  let storageStatus = 'ok';

  try {
    const testFile = path.join(config.dataDir, '.health_check.tmp');
    fs.writeFileSync(testFile, 'ok', 'utf-8');
    fs.unlinkSync(testFile);
  } catch (err: any) {
    dbStatus = `unhealthy: ${err.message}`;
  }

  try {
    const testFile = path.join(config.storageDir, '.health_check.tmp');
    fs.writeFileSync(testFile, 'ok', 'utf-8');
    fs.unlinkSync(testFile);
  } catch (err: any) {
    storageStatus = `unhealthy: ${err.message}`;
  }

  const isHealthy = dbStatus === 'ok' && storageStatus === 'ok';

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    services: {
      database: dbStatus,
      storage: storageStatus,
    },
  });
});

// Auth routes
apiRouter.post('/auth/register', (req, res, next) => authController.register(req, res, next));
apiRouter.post('/auth/login', (req, res, next) => authController.login(req, res, next));
apiRouter.get('/auth/me', authenticate, (req, res, next) => authController.me(req, res, next));

// Profile routes
apiRouter.get('/profile', authenticate, (req, res, next) => profileController.getProfile(req, res, next));
apiRouter.put('/profile', authenticate, (req, res, next) => profileController.updateProfile(req, res, next));

// Document routes
apiRouter.post('/documents', authenticate, upload.single('file'), (req, res, next) => documentController.upload(req, res, next));
apiRouter.get('/documents', authenticate, (req, res, next) => documentController.list(req, res, next));
apiRouter.get('/documents/:id', authenticate, (req, res, next) => documentController.getOne(req, res, next));
apiRouter.delete('/documents/:id', authenticate, (req, res, next) => documentController.delete(req, res, next));

// Application routes
apiRouter.get('/applications', authenticate, (req, res, next) => applicationController.list(req, res, next));
apiRouter.get('/applications/:id', authenticate, (req, res, next) => applicationController.getOne(req, res, next));
apiRouter.get('/applications/:id/readiness', authenticate, (req, res, next) => applicationController.getReadiness(req, res, next));

// Consent Request routes
// Phase 1.1 & 1.4: Require recipient authentication for creating requests and checking status
apiRouter.post('/consent-requests', authenticateRecipient, (req, res, next) => consentController.createRequest(req as any, res, next));
apiRouter.get('/consent-requests/:id', authenticate, (req, res, next) => consentController.getRequest(req, res, next));
apiRouter.get('/consent-requests/:id/status', authenticateRecipient, (req, res, next) => consentController.getRequestStatus(req as any, res, next));
apiRouter.post('/consent-requests/:id/grant', authenticate, (req, res, next) => consentController.grant(req, res, next));
apiRouter.post('/consent-requests/:id/deny', authenticate, (req, res, next) => consentController.deny(req, res, next));

// Third-party retrieval routes
// Phase 1.1: Must be authenticated with recipient key
apiRouter.get('/third-party/consents/:consentId/profile', authenticateRecipient, (req, res, next) => retrievalController.getAuthorizedProfile(req, res, next));
apiRouter.get('/third-party/consents/:consentId/documents', authenticateRecipient, (req, res, next) => retrievalController.getAuthorizedDocumentsList(req, res, next));
apiRouter.get('/third-party/consents/:consentId/documents/:documentId', authenticateRecipient, (req, res, next) => retrievalController.getAuthorizedDocument(req, res, next));

// Consent Management routes
apiRouter.get('/consents', authenticate, (req, res, next) => consentController.listConsents(req, res, next));
apiRouter.post('/consents/:id/revoke', authenticate, (req, res, next) => consentController.revoke(req, res, next));

// Audit routes
apiRouter.get('/activity', authenticate, (req, res, next) => auditController.list(req, res, next));
