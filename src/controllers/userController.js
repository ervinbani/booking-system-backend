import User, { roleRank } from '../models/User.js';
import { t, validate } from '../i18n/index.js';
import { revokeAllRefreshTokens } from '../services/refreshTokens.js';
import { AppError } from '../utils/AppError.js';
import { publicUser } from '../utils/serializers.js';
import { objectId } from '../validators/common.js';
import {
  createUserSchema,
  listUsersSchema,
  resetPasswordSchema,
  updateUserSchema,
} from '../validators/user.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Users can only assign roles, and manage users, strictly below their own rank.
const ensureCanAssign = (actor, role) => {
  if (roleRank(role) >= roleRank(actor.role)) {
    throw new AppError('user.cannotAssignRole', 403, { role });
  }
};

const findManageableUser = async (req, select) => {
  const id = validate(req, objectId, req.params.id);
  const query = User.findOne({ _id: id, tenantId: req.tenantId });
  if (select) query.select(select);
  const user = await query;
  if (!user) throw new AppError('user.notFound', 404);
  if (user._id.equals(req.user._id)) {
    throw new AppError('user.cannotEditSelf', 403);
  }
  if (roleRank(user.role) >= roleRank(req.user.role)) {
    throw new AppError('user.cannotManage', 403);
  }
  return user;
};

export const listUsers = async (req, res) => {
  const { role, isActive, search, page, limit } = validate(req, listUsersSchema, req.query);
  const filter = { tenantId: req.tenantId };
  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive;
  if (search) {
    const rx = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ email: rx }, { firstName: rx }, { lastName: rx }];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ lastName: 1, firstName: 1 }).skip((page - 1) * limit).limit(limit),
    User.countDocuments(filter),
  ]);
  res.json({ success: true, data: users.map(publicUser), page, limit, total });
};

export const getUser = async (req, res) => {
  const id = validate(req, objectId, req.params.id);
  const user = await User.findOne({ _id: id, tenantId: req.tenantId });
  if (!user) throw new AppError('user.notFound', 404);
  res.json({ success: true, data: publicUser(user) });
};

export const createUser = async (req, res) => {
  const data = validate(req, createUserSchema, req.body);
  ensureCanAssign(req.user, data.role);
  const user = await User.create({ ...data, tenantId: req.tenantId });
  res.status(201).json({ success: true, data: publicUser(user) });
};

export const updateUser = async (req, res) => {
  const data = validate(req, updateUserSchema, req.body);
  const user = await findManageableUser(req);
  if (data.role) ensureCanAssign(req.user, data.role);
  user.set(data);
  await user.save();
  if (data.isActive === false) await revokeAllRefreshTokens(user._id);
  res.json({ success: true, data: publicUser(user) });
};

export const resetUserPassword = async (req, res) => {
  const { password } = validate(req, resetPasswordSchema, req.body);
  const user = await findManageableUser(req, '+password');
  user.password = password;
  await user.save();
  await revokeAllRefreshTokens(user._id);
  res.json({ success: true, message: t(req.lang, 'user.passwordReset') });
};
