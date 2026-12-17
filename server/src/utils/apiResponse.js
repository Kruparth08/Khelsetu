export function sendSuccess(res, { statusCode = 200, message = 'OK', data = null, meta = null } = {}) {
  const payload = {
    success: true,
    message,
    data,
    ...(meta ? { meta } : {}),
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(payload);
}

export function sendCreated(res, { message = 'Resource created successfully', data = null, meta = null } = {}) {
  return sendSuccess(res, { statusCode: 201, message, data, meta });
}

export function sendError(
  res,
  { statusCode = 500, message = 'Internal server error', code = 'INTERNAL_ERROR', errors = null, requestId = null } = {}
) {
  const payload = {
    success: false,
    message,
    code,
    ...(errors ? { errors } : {}),
    ...(requestId ? { requestId } : {}),
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(payload);
}
