import AppError from '../utils/AppError.js';

export function validate(schemas = {}) {
  return (req, res, next) => {
    const validationErrors = [];

    for (const target of ['params', 'query', 'body']) {
      const schema = schemas[target];
      if (!schema) continue;
      const result = schema.safeParse(req[target]);
      if (!result.success) {
        for (const issue of result.error.issues) {
          validationErrors.push({
            location: target,
            field: issue.path.join('.') || target,
            message: issue.message,
          });
        }
      } else {
        // Express 5 defines req.query as a prototype getter, so redefine cleanly when needed
        if (target === 'query') {
          Object.defineProperty(req, 'query', {
            value: result.data,
            writable: true,
            enumerable: true,
            configurable: true,
          });
        } else {
          req[target] = result.data;
        }
      }
    }

    if (validationErrors.length > 0) {
      return next(
        new AppError('Request validation failed', 400, {
          code: 'VALIDATION_ERROR',
          errors: validationErrors,
        })
      );
    }

    next();
  };
}

export default validate;
