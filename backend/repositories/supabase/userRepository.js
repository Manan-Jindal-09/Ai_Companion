const bcrypt = require('bcryptjs');
const { getSupabaseAdmin } = require('../../config/supabase');

const DEFAULT_PREFERENCES = {
  aiPersonality: 'empathetic',
  voiceId: 'nova',
  language: 'en',
  autoSpeak: true,
  theme: 'dark',
};

const DEFAULT_EMOTIONAL_PROFILE = {
  dominantEmotion: 'neutral',
  lastCheckedIn: null,
  streakDays: 0,
};

const mapRowToUser = (row, includePasswordHash = false) => {
  if (!row) return null;

  const user = {
    id: row.id,
    _id: row.id,
    name: row.name,
    email: row.email,
    avatar: row.avatar,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(row.preferences || {}),
    },
    emotionalProfile: {
      ...DEFAULT_EMOTIONAL_PROFILE,
      ...(row.emotional_profile || {}),
    },
    isActive: row.is_active,
    lastSeen: row.last_seen,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };

  if (includePasswordHash) {
    user.passwordHash = row.password_hash;
  }

  user.toSafeObject = () => ({ ...user, passwordHash: undefined });

  return user;
};

const buildUserSelect = (includePasswordHash = false) => {
  const columns = [
    'id',
    'name',
    'email',
    'avatar',
    'preferences',
    'emotional_profile',
    'is_active',
    'last_seen',
    'created_at',
    'updated_at',
  ];

  if (includePasswordHash) {
    columns.push('password_hash');
  }

  return columns.join(', ');
};

const findUserByEmail = async (email, { includePasswordHash = false } = {}) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('app_users')
    .select(buildUserSelect(includePasswordHash))
    .eq('email', email.toLowerCase().trim())
    .maybeSingle();

  if (error) throw error;
  return mapRowToUser(data, includePasswordHash);
};

const findUserById = async (id, { includePasswordHash = false } = {}) => {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from('app_users')
    .select(buildUserSelect(includePasswordHash))
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  return mapRowToUser(data, includePasswordHash);
};

const createUser = async ({ name, email, password }) => {
  const supabase = getSupabaseAdmin();
  const rounds = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;
  const passwordHash = await bcrypt.hash(password, rounds);

  const payload = {
    name: name.trim(),
    email: email.toLowerCase().trim(),
    password_hash: passwordHash,
    preferences: DEFAULT_PREFERENCES,
    emotional_profile: {
      ...DEFAULT_EMOTIONAL_PROFILE,
      lastCheckedIn: new Date().toISOString(),
    },
  };

  const { data, error } = await supabase
    .from('app_users')
    .insert(payload)
    .select(buildUserSelect(false))
    .single();

  if (error) throw error;
  return mapRowToUser(data);
};

const comparePassword = async (candidatePassword, passwordHash) =>
  bcrypt.compare(candidatePassword, passwordHash);

const updateUserPreferences = async (userId, updates) => {
  const supabase = getSupabaseAdmin();
  const current = await findUserById(userId);
  if (!current) return null;

  const { data, error } = await supabase
    .from('app_users')
    .update({
      preferences: {
        ...current.preferences,
        ...updates,
      },
    })
    .eq('id', userId)
    .select(buildUserSelect(false))
    .single();

  if (error) throw error;
  return mapRowToUser(data);
};

const touchLastSeen = async (userId) => {
  const supabase = getSupabaseAdmin();
  const { error } = await supabase
    .from('app_users')
    .update({ last_seen: new Date().toISOString() })
    .eq('id', userId);

  if (error) throw error;
};

module.exports = {
  comparePassword,
  createUser,
  findUserByEmail,
  findUserById,
  touchLastSeen,
  updateUserPreferences,
};
