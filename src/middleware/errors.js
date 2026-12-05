export function notFound(_req, res) {
  res.status(404).json({ error: 'NOT_FOUND', message: 'Recurso no encontrado.' });
}
export function errorHandler(err, req, res, _next) {
  const status = Number.isInteger(err.status) ? err.status : 500;
  if (status >= 500) console.error(`[${req.id}]`, err);
  res.status(status).json({
    error: err.code || (status === 500 ? 'INTERNAL_ERROR' : 'REQUEST_ERROR'),
    message: status === 500 ? 'Ocurrió un error interno.' : err.message,
    requestId: req.id
  });
}
