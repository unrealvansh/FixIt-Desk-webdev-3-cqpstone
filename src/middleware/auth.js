const jwt = require('jsonwebtoken');
const User = require('../models/User');
const AppError = require('../utils/AppError');

// Authentication: who are you? Reads "Authorization: Bearer <token>".
async function protect(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Not logged in. Token missing', 401);

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError('Invalid or expired token', 401);
  }

  const user = await User.findById(payload.id);
  if (!user || !user.isActive) throw new AppError('Account not found or deactivated', 401);
  req.user = user;
  next();
}

// Authorization: are you allowed? Usage: authorize('admin', 'technician')
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) throw new AppError(`Role '${req.user.role}' cannot access this resource`, 403);
  next();
};

const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });

module.exports = { protect, authorize, signToken };
