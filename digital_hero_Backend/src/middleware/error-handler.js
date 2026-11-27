import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../shared/errors/app-error.js';

export function expressErrorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
        details: err.details,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed',
        details: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
      },
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    res.status(400).json({
      success: false,
      error: {
        code: err.code || 'UPLOAD_ERROR',
        message: err.message,
      },
    });
    return;
  }

  const statusCode = err?.statusCode ?? err?.status ?? 500;
  if (statusCode >= 500) {
    console.error('[Express Unhandled Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: err?.code || 'INTERNAL_ERROR',
      message: err?.message || 'Internal server error',
    },
  });
}
