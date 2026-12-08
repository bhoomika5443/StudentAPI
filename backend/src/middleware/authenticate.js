const jwt = require('jsonwebtoken');

module.exports = function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication token is required.' });
  }

  const token = authorization.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Authentication token is required.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.tokenUse !== 'access') {
      return res.status(401).json({ error: 'Authentication token is invalid or expired.' });
    }
    req.user = { id: payload.sub };
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Authentication token is invalid or expired.' });
  }
};
