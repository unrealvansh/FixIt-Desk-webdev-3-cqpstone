const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');
const { ok } = require('../utils/respond');

exports.register = async (req, res) => {
  const { name, email, password, phone, block, room } = req.body;
  if (!block) throw new AppError('Block is required', 400);
  const user = await User.create({ name, email, password, phone, block, room, role: 'resident' });
  ok(res, { token: signToken(user), user: user.toPublic() }, 'Registered successfully', 201);
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required', 400);
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw new AppError('Invalid email or password', 401);
  if (!user.isActive) throw new AppError('Account is deactivated. Contact the admin', 403);
  ok(res, { token: signToken(user), user: user.toPublic() }, 'Login successful');
};

exports.me = (req, res) => ok(res, req.user.toPublic());

exports.updateMe = async (req, res) => {
  const user = await User.findById(req.user._id);
  for (const field of ['name', 'phone', 'room', 'block']) {
    if (req.body[field] !== undefined) user[field] = req.body[field];
  }
  if (req.body.password) user.password = req.body.password;
  await user.save();
  ok(res, user.toPublic(), 'Profile updated');
};
