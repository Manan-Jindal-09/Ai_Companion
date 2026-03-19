const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const logger = require('../config/logger');
const authData = require('../services/authDataService');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// ─── POST /api/auth/register ──────────────────────────────────────────────────
const register = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { name, email, password } = req.body;

    const existing = await authData.findUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const user = await authData.createUser({ name, email, password });
    const token = generateToken(user._id);

    logger.info(`New user registered: ${email}`);
    res.status(201).json({ token, user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
const login = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { email, password } = req.body;

    const user = await authData.findUserByEmail(email, { includePassword: true });
    if (!user || !(await authData.comparePassword(user, password))) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ error: 'Account deactivated. Contact support.' });
    }

    const token = generateToken(user._id);
    logger.info(`User logged in: ${email}`);
    res.json({ token, user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
const getMe = async (req, res) => {
  res.json({ user: req.user.toSafeObject() });
};

// ─── PUT /api/auth/preferences ────────────────────────────────────────────────
const updatePreferences = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { aiPersonality, voiceId, language, autoSpeak, theme } = req.body;
    const updates = {};

    if (aiPersonality) updates.aiPersonality = aiPersonality;
    if (voiceId) updates.voiceId = voiceId;
    if (language) updates.language = language;
    if (autoSpeak !== undefined) updates.autoSpeak = autoSpeak;
    if (theme) updates.theme = theme;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid preference updates provided.' });
    }

    const user = await authData.updatePreferences(req.user._id, updates);

    res.json({ user: user.toSafeObject() });
  } catch (err) {
    next(err);
  }
};

module.exports = { register, login, getMe, updatePreferences };
