export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Revisa los datos enviados.',
        details: parsed.error.issues.map(i => ({ path: i.path.join('.'), message: i.message })),
        requestId: req.id
      });
    }
    req.validatedBody = parsed.data;
    next();
  };
}
