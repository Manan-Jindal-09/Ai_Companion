const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [50, 'Name cannot exceed 50 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },
    avatar: {
      type: String,
      default: null,
    },
    preferences: {
      aiPersonality: {
        type: String,
        enum: ['empathetic', 'motivational', 'analytical', 'playful', 'calm'],
        default: 'empathetic',
      },
      voiceId: {
        type: String,
        default: 'nova',
      },
      language: {
        type: String,
        default: 'en',
      },
      autoSpeak: {
        type: Boolean,
        default: true,
      },
      theme: {
        type: String,
        enum: ['dark', 'light', 'auto', 'cinematic'],
        default: 'dark',
      },
    },
    emotionalProfile: {
      dominantEmotion: { type: String, default: 'neutral' },
      lastCheckedIn: { type: Date, default: Date.now },
      streakDays: { type: Number, default: 0 },
    },
    isActive: { type: Boolean, default: true },
    lastSeen: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// ─── Pre-save Hook: Hash Password ─────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const rounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
  this.password = await bcrypt.hash(this.password, rounds);
  next();
});

// ─── Instance Method: Compare Password ───────────────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// ─── Instance Method: Safe User Object ───────────────────────────────────────
userSchema.methods.toSafeObject = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
