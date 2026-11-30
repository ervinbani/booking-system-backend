import User from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

export const authenticate = async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError('auth.required', 401);

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    throw new AppError('auth.invalidToken', 401);
  }

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive) throw new AppError('auth.userDisabled', 401);
  if (user.changedPasswordAfter(payload.iat)) {
    throw new AppError('auth.passwordChanged', 401);
  }

  req.user = user;
  req.tenantId = user.tenantId;
  next();
};

export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user || !roles.includes(req.user.role)) throw new AppError('auth.forbidden', 403);
  next();
};
