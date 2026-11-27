import { AppError } from '../shared/errors/app-error.js';

export function requireRoles(...allowed) {
  return (req, _res, next) => {
    if (!req.actor) {
      return next(new AppError(401, 'Authentication required.', undefined, 'UNAUTHORIZED'));
    }
    const matched = allowed.some((role) => req.actor.roles.includes(role));
    if (!matched) {
      return next(
        new AppError(
          403,
          `Access denied. Required role: ${allowed.join(' or ')}.`,
          undefined,
          'FORBIDDEN'
        )
      );
    }
    next();
  };
}
