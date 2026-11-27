export class AppError extends Error {
  constructor(statusCode, message, details, code = 'APP_ERROR') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
