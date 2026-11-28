import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// Ordered from highest to lowest privilege.
export const ROLES = ['super_admin', 'tenant_admin', 'manager', 'team_leader', 'staff'];

// Higher number = more privilege.
export const roleRank = (role) => ROLES.length - ROLES.indexOf(role);

const userSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: [true, 'Tenant is required'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false,
  },
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
  },
  role: {
    type: String,
    enum: ROLES,
    default: 'staff',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
  passwordChangedAt: Date,
}, { timestamps: true });

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
  // Back-date by 1s so a token issued right after the change is still valid.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

// True if the token (iat in seconds) was issued before the last password change.
userSchema.methods.changedPasswordAfter = function (iat) {
  return Boolean(this.passwordChangedAt) && iat * 1000 < this.passwordChangedAt.getTime();
};

userSchema.methods.comparePassword = async function (candidate) {
  return bcrypt.compare(candidate, this.password);
};

export default mongoose.model('User', userSchema);
