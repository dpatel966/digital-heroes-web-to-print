import type { FastifyRequest } from 'fastify';
import { AppError } from '../shared/errors/app-error.js';
import type { RoleCode } from '../shared/types/common.js';

export function requireRoles(...allowed: RoleCode[]) {
  return async (request: FastifyRequest): Promise<void> => {
    if (!request.actor) {
      throw new AppError(401, 'Authentication required.', undefined, 'UNAUTHORIZED');
    }
    const matched = allowed.some((role) => request.actor!.roles.includes(role));
    if (!matched) {
      throw new AppError(
        403,
        `Access denied. Required role: ${allowed.join(' or ')}.`,
        undefined,
        'FORBIDDEN'
      );
    }
  };
}
