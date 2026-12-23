export function errorHandler(err, _req, res, _next) {
  const status = err.statusCode || 500;
  const code = err.code || "INTERNAL_ERROR";
  const message = status >= 500 ? "Unexpected server error" : err.message;
  res.status(status).json({ error: message, code, details: err.details || null });
}
