module.exports = function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);

  if (error.code === 11000) {
    const field = Object.keys(error.keyPattern || {})[0] || 'value';
    return res.status(409).json({ error: `${field} already exists.` });
  }
  if (error.name === 'ValidationError') {
    return res.status(400).json({
      error: 'Data validation failed.',
      details: Object.values(error.errors).map(({ path, message }) => ({ field: path, message }))
    });
  }
  if (error.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid resource identifier.' });
  }

  console.error(error);
  return res.status(500).json({ error: 'An unexpected server error occurred.' });
};
