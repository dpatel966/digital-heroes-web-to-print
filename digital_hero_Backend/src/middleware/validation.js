import { AppError } from '../shared/errors/app-error.js';

export function parseWithSchema(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(
      400,
      'Validation failed',
      result.error.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
      'VALIDATION_ERROR'
    );
  }
  return result.data;
}
