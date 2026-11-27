import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { ZodError } from 'zod';
import { AppError } from '../shared/errors/app-error.js';

export function fastifyErrorHandler(
  error: FastifyError | Error,
  _request: FastifyRequest,
  reply: FastifyReply
): void {
  if (error instanceof AppError) {
    void reply.status(error.statusCode).send({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  if (error instanceof ZodError) {
    void reply.status(400).send({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Input validation failed',
        details: error.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
      },
    });
    return;
  }

  const statusCode = (error as FastifyError).statusCode ?? 500;
  if (statusCode >= 500) {
    console.error('[Fastify Unhandled Error]', error);
  }

  void reply.status(statusCode).send({
    success: false,
    error: {
      code: (error as FastifyError).code || 'INTERNAL_ERROR',
      message: error.message || 'Internal server error',
    },
  });
}
