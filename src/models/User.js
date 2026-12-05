const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { CATEGORIES, BLOCKS } = require('../constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Email is invalid'],
    },
    password: { type: String, required: true, minlength: [6, 'Password must be at least 6 characters'], select: false },
    role: { type: String, enum: ['resident', 'technician', 'admin'], default: 'resident' },
    phone: { type: String, trim: true, maxlength: 15 },
    block: { type: String, enum: [...BLOCKS, null], default: null },
    room: { type: String, trim: true, maxlength: 20 },
    skills: [{ type: String, enum: CATEGORIES }],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

userSchema.methods.toPublic = function () {
  const { _id, name, email, role, phone, block, room, skills, isActive } = this;
  return { id: _id, name, email, role, phone, block, room, skills, isActive };
};

module.exports = mongoose.model('User', userSchema);
