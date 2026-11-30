import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import RefreshToken from '../models/RefreshToken.js';
import { AppError } from '../utils/AppError.js';

export const issueRefreshToken = async (user) => {
  const jti = randomUUID();
  const token = jwt.sign({ sub: user.id }, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN,
    jwtid: jti,
  });
  const expiresAt = new Date(jwt.decode(token).exp * 1000);
  await RefreshToken.create({ jti, user: user._id, expiresAt });
  return { token, expiresAt };
};

const verify = (token) => {
  try {
    const payload = jwt.verify(token, env.JWT_REFRESH_SECRET);
    if (!payload.jti) throw new Error('missing jti');
    return payload;
  } catch {
    throw new AppError('Invalid or expired refresh token', 401);
  }
};

// Consumes a refresh token so it can't be used again (rotation).
// A validly signed token that is no longer stored was already used, logged
// out or revoked. Treat that as possible theft and end all the user's sessions.
export const consumeRefreshToken = async (token) => {
  const payload = verify(token);
  const stored = await RefreshToken.findOneAndDelete({ jti: payload.jti, user: payload.sub });
  if (!stored) {
    await RefreshToken.deleteMany({ user: payload.sub });
    throw new AppError('Refresh token is no longer valid, please log in again', 401);
  }
  return payload;
};

export const revokeRefreshToken = async (token) => {
  try {
    const { jti } = verify(token);
    await RefreshToken.deleteOne({ jti });
  } catch {
    // Logging out with a bad or expired token is not an error.
  }
};

export const revokeAllRefreshTokens = (userId) => RefreshToken.deleteMany({ user: userId });
