const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['resident', 'technician', 'admin'];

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
    role: { type: String, enum: ROLES, default: 'resident' },
    phone: { type: String, trim: true, maxlength: 15 },
    room: { type: String, trim: true, maxlength: 20 }, // resident: room / flat number
    skills: [{ type: String, enum: ['plumbing', 'electrical', 'carpentry', 'internet', 'cleaning', 'other'] }], // technician
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Hash the password whenever it is set or changed.
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.matchPassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
