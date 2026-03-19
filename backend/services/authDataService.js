const User = require('../models/User');
const { isSupabaseEnabled } = require('../config/supabase');
const supabaseUsers = require('../repositories/supabase/userRepository');

const createMongoUserFacade = (user) => {
  if (!user) return null;

  return {
    ...user.toObject(),
    id: user._id?.toString() || user.id,
    _id: user._id?.toString() || user.id,
    comparePassword: user.comparePassword.bind(user),
    toSafeObject: () => user.toSafeObject(),
  };
};

const createSupabaseUserFacade = (user) => {
  if (!user) return null;

  return {
    ...user,
    id: user.id,
    _id: user.id,
    toSafeObject: () => {
      const safe = { ...user };
      delete safe.passwordHash;
      delete safe.toSafeObject;
      return safe;
    },
  };
};

const normalizeUser = (user) =>
  isSupabaseEnabled() ? createSupabaseUserFacade(user) : createMongoUserFacade(user);

const findUserByEmail = async (email, { includePassword = false } = {}) => {
  if (isSupabaseEnabled()) {
    const user = await supabaseUsers.findUserByEmail(email, { includePasswordHash: includePassword });
    return normalizeUser(user);
  }

  let query = User.findOne({ email });
  if (includePassword) {
    query = query.select('+password');
  }
  const user = await query;
  return normalizeUser(user);
};

const findUserById = async (id, { includePassword = false } = {}) => {
  if (isSupabaseEnabled()) {
    const user = await supabaseUsers.findUserById(id, { includePasswordHash: includePassword });
    return normalizeUser(user);
  }

  let query = User.findById(id);
  if (includePassword) {
    query = query.select('+password');
  } else {
    query = query.select('-password');
  }

  const user = await query;
  return normalizeUser(user);
};

const createUser = async ({ name, email, password }) => {
  if (isSupabaseEnabled()) {
    const user = await supabaseUsers.createUser({ name, email, password });
    return normalizeUser(user);
  }

  const user = await User.create({ name, email, password });
  return normalizeUser(user);
};

const comparePassword = async (user, candidatePassword) => {
  if (!user) return false;

  if (isSupabaseEnabled()) {
    return supabaseUsers.comparePassword(candidatePassword, user.passwordHash);
  }

  return user.comparePassword(candidatePassword);
};

const updatePreferences = async (userId, updates) => {
  if (isSupabaseEnabled()) {
    const user = await supabaseUsers.updateUserPreferences(userId, updates);
    return normalizeUser(user);
  }

  const mongoUpdates = {};
  Object.entries(updates).forEach(([key, value]) => {
    mongoUpdates[`preferences.${key}`] = value;
  });

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: mongoUpdates },
    { new: true, runValidators: true }
  );

  return normalizeUser(user);
};

const touchLastSeen = async (userId) => {
  if (isSupabaseEnabled()) {
    await supabaseUsers.touchLastSeen(userId);
    return;
  }

  await User.findByIdAndUpdate(userId, { $set: { lastSeen: new Date() } });
};

module.exports = {
  comparePassword,
  createUser,
  findUserByEmail,
  findUserById,
  touchLastSeen,
  updatePreferences,
};
