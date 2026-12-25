export function errorHandler(err, req, res, _next) {
  console.error("EXPRESS ERROR:", req.method, req.originalUrl, err?.stack || err);

  const status = err?.statusCode || err?.status || 500;
  const code = err?.code || "INTERNAL_ERROR";
  const message =
    status >= 500 && process.env.NODE_ENV === "production"
      ? "Unexpected server error"
      : err?.message || "Unexpected server error";

  res.status(status).json({
    error: message,
    message,
    code,
    details: err?.details || null,
  });
}