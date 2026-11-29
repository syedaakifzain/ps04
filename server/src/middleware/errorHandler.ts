import { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/httpErrors';

export const errorHandler = (
  err: any,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const isHttpError = err instanceof HttpError || (typeof err.status === 'number' && typeof err.code === 'string');
  const status = isHttpError ? err.status : 500;
  const isDev = process.env.NODE_ENV !== 'production';

  // Do not pollute logs with stack traces for standard client/authorization errors (4xx)
  if (status >= 500) {
    console.error('[SERVER ERROR]:', err);
  } else if (isDev) {
    console.warn(`[CLIENT ${status}]: ${err.code} - ${err.message}`);
  }

  // Handle Multer upload errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    res.status(413).json({
      error: {
        code: 'FILE_TOO_LARGE',
        message: 'File size exceeds maximum permitted limit (10MB)',
      },
    });
    return;
  }

  const code = isHttpError ? err.code : 'INTERNAL_SERVER_ERROR';
  const message =
    status >= 500 && !isDev
      ? 'An unexpected server error occurred. Please try again later.'
      : err.message || 'An error occurred';

  res.status(status).json({
    error: {
      code,
      message,
      ...(isDev && err.details ? { details: err.details } : {}),
    },
  });
};
