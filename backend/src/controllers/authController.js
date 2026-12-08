const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../middleware/asyncHandler');

function createTokenPair(userId) {
  const subject = userId.toString();
  return {
    token: jwt.sign({ tokenUse: 'access', jti: crypto.randomBytes(16).toString('hex') }, process.env.JWT_SECRET, {
      subject,
      expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m'
    }),
    refreshToken: jwt.sign({ tokenUse: 'refresh', jti: crypto.randomBytes(16).toString('hex') }, process.env.JWT_REFRESH_SECRET, {
      subject,
      expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d'
    })
  };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

async function issueSession(user) {
  const tokens = createTokenPair(user._id);
  await User.findByIdAndUpdate(user._id, {
    refreshTokenHash: hashToken(tokens.refreshToken)
  });
  return {
    ...tokens,
    user: { id: user._id, email: user.email }
  };
}

exports.register = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = await User.create({ email, password: req.body.password });
  return res.status(201).json(await issueSession(user));
});

exports.login = asyncHandler(async (req, res) => {
  const email = req.body.email.toLowerCase();
  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await bcrypt.compare(req.body.password, user.password))) {
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  return res.status(200).json(await issueSession(user));
});

exports.refresh = asyncHandler(async (req, res) => {
  let payload;
  try {
    payload = jwt.verify(req.body.refreshToken, process.env.JWT_REFRESH_SECRET);
  } catch (error) {
    return res.status(401).json({ error: 'Refresh token is invalid or expired.' });
  }
  if (payload.tokenUse !== 'refresh') {
    return res.status(401).json({ error: 'Refresh token is invalid or expired.' });
  }

  const tokens = createTokenPair(payload.sub);
  const user = await User.findOneAndUpdate(
    {
      _id: payload.sub,
      refreshTokenHash: hashToken(req.body.refreshToken)
    },
    { $set: { refreshTokenHash: hashToken(tokens.refreshToken) } },
    { new: true, projection: { email: 1 } }
  );
  if (!user) {
    return res.status(401).json({ error: 'Refresh token is invalid or expired.' });
  }

  return res.status(200).json({
    ...tokens,
    user: { id: user._id, email: user.email }
  });
});
