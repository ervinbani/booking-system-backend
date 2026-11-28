import Tenant from '../models/Tenant.js';
import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { publicUser } from '../utils/serializers.js';
import {
  REFRESH_COOKIE,
  refreshCookieOptions,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/tokens.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.js';

const sendSession = (res, user, status = 200) => {
  res.cookie(REFRESH_COOKIE, signRefreshToken(user), refreshCookieOptions);
  res.status(status).json({
    success: true,
    accessToken: signAccessToken(user),
    user: publicUser(user),
  });
};

export const register = async (req, res) => {
  const data = registerSchema.parse(req.body);

  const tenant = await Tenant.create({
    name: data.tenantName,
    slug: data.tenantSlug,
    email: data.email,
  });

  try {
    const user = await User.create({
      tenantId: tenant._id,
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      role: 'tenant_admin',
    });
    sendSession(res, user, 201);
  } catch (err) {
    await Tenant.deleteOne({ _id: tenant._id });
    throw err;
  }
};

export const login = async (req, res) => {
  const { email, password } = loginSchema.parse(req.body);
  const user = await User.findOne({ email }).select('+password');
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw new AppError('Invalid credentials', 401);
  }
  sendSession(res, user);
};

export const refresh = async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new AppError('Refresh token missing', 401);

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new AppError('User not found or disabled', 401);
  if (user.changedPasswordAfter(payload.iat)) {
    throw new AppError('Password changed, please log in again', 401);
  }
  sendSession(res, user);
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError('Current password is incorrect', 401);
  }
  user.password = newPassword;
  await user.save();
  // Old tokens are now rejected; give the caller a fresh session.
  sendSession(res, user);
};

export const logout = (_req, res) => {
  res.clearCookie(REFRESH_COOKIE, { ...refreshCookieOptions, maxAge: undefined });
  res.json({ success: true });
};

export const me = (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
};
