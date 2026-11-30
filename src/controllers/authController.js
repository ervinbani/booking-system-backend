import Tenant from '../models/Tenant.js';
import { validate } from '../i18n/index.js';
import User from '../models/User.js';
import {
  consumeRefreshToken,
  issueRefreshToken,
  revokeAllRefreshTokens,
  revokeRefreshToken,
} from '../services/refreshTokens.js';
import { AppError } from '../utils/AppError.js';
import { publicUser } from '../utils/serializers.js';
import { REFRESH_COOKIE, refreshCookieOptions, signAccessToken } from '../utils/tokens.js';
import { changePasswordSchema, loginSchema, registerSchema } from '../validators/auth.js';

const sendSession = async (res, user, status = 200) => {
  const { token, expiresAt } = await issueRefreshToken(user);
  res.cookie(REFRESH_COOKIE, token, { ...refreshCookieOptions, expires: expiresAt });
  res.status(status).json({
    success: true,
    accessToken: signAccessToken(user),
    user: publicUser(user),
  });
};

export const register = async (req, res) => {
  const data = validate(req, registerSchema, req.body);

  const tenant = await Tenant.create({
    name: data.tenantName,
    slug: data.tenantSlug,
    email: data.email,
  });

  let user;
  try {
    user = await User.create({
      tenantId: tenant._id,
      email: data.email,
      password: data.password,
      firstName: data.firstName,
      lastName: data.lastName,
      role: 'tenant_admin',
    });
  } catch (err) {
    await Tenant.deleteOne({ _id: tenant._id });
    throw err;
  }
  await sendSession(res, user, 201);
};

export const login = async (req, res) => {
  const { email, password } = validate(req, loginSchema, req.body);
  const user = await User.findOne({ email }).select('+password');
  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw new AppError('auth.invalidCredentials', 401);
  }
  await sendSession(res, user);
};

export const refresh = async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (!token) throw new AppError('auth.refreshMissing', 401);

  const payload = await consumeRefreshToken(token);
  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new AppError('auth.userDisabled', 401);
  if (user.changedPasswordAfter(payload.iat)) {
    throw new AppError('auth.passwordChanged', 401);
  }
  await sendSession(res, user);
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = validate(req, changePasswordSchema, req.body);
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw new AppError('auth.wrongCurrentPassword', 401);
  }
  user.password = newPassword;
  await user.save();
  // End every other session, then give the caller a fresh one.
  await revokeAllRefreshTokens(user._id);
  await sendSession(res, user);
};

export const logout = async (req, res) => {
  const token = req.cookies?.[REFRESH_COOKIE];
  if (token) await revokeRefreshToken(token);
  res.clearCookie(REFRESH_COOKIE, refreshCookieOptions);
  res.json({ success: true });
};

export const me = (req, res) => {
  res.json({ success: true, user: publicUser(req.user) });
};
