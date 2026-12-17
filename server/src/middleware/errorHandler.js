import { ZodError } from 'zod';
import env from '../config/env.js';
import { sendError } from '../utils/apiResponse.js';
import logger from '../utils/logger.js';

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || err.status || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Internal server error';
  let errors = err.errors || null;

  if (err instanceof ZodError) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = 'Request validation failed';
    errors = err.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
  } else if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request payload';
  } else if (err.code === 'P2002') {
    statusCode = 409;
    code = 'UNIQUE_CONSTRAINT_VIOLATION';
    message = 'A record with this unique value already exists';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    code = 'FOREIGN_KEY_VIOLATION';
    message = 'Referenced record does not exist or is in use';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    code = 'RECORD_NOT_FOUND';
    message = 'Requested record was not found';
  }

  if (statusCode >= 500) {
    logger.error('Unhandled API Error', {
      requestId: req.requestId,
      method: req.method,
      path: req.originalUrl,
      code,
      message: err.message,
      ...(env.isDev ? { stack: err.stack } : {}),
    });
  }

  return sendError(res, {
    statusCode,
    message: env.isProd && statusCode >= 500 ? 'Internal server error' : message,
    code,
    errors,
    requestId: req.requestId,
  });
}

export default errorHandler;
