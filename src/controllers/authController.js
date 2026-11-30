const User = require('../models/User');
const AppError = require('../utils/AppError');
const { signToken } = require('../middleware/auth');

const publicUser = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role, phone: u.phone, room: u.room, skills: u.skills });

// Public sign-up is for residents only; technicians are created by the admin.
exports.register = async (req, res) => {
  const { name, email, password, phone, room } = req.body;
  const user = await User.create({ name, email, password, phone, room, role: 'resident' });
  res.status(201).json({ success: true, message: 'Registered successfully', data: { token: signToken(user), user: publicUser(user) } });
};

exports.login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) throw new AppError('Email and password are required', 400);
  const user = await User.findOne({ email: String(email).toLowerCase() }).select('+password');
  if (!user || !(await user.matchPassword(password))) throw new AppError('Invalid email or password', 401);
  if (!user.isActive) throw new AppError('Account is deactivated. Contact the admin', 403);
  res.json({ success: true, message: 'Login successful', data: { token: signToken(user), user: publicUser(user) } });
};

exports.me = (req, res) => res.json({ success: true, data: publicUser(req.user) });

exports.updateMe = async (req, res) => {
  const { name, phone, room, password } = req.body; // role/email/isActive are deliberately not editable here
  const user = await User.findById(req.user._id);
  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (room !== undefined) user.room = room;
  if (password) user.password = password;
  await user.save();
  res.json({ success: true, message: 'Profile updated', data: publicUser(user) });
};

exports.publicUser = publicUser;
