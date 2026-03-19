const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { validationResult } = require('express-validator');
const { transcribeAudio, textToSpeech } = require('../services/aiService');
const logger = require('../config/logger');

// ─── Multer Config ────────────────────────────────────────────────────────────
const uploadsDir = path.join(__dirname, '../uploads/voice');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadsDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.webm';
    cb(null, `voice_${uuidv4()}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const allowed = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/m4a'];
  if (allowed.includes(file.mimetype) || file.mimetype.startsWith('audio/')) {
    cb(null, true);
  } else {
    cb(new Error('Only audio files are allowed.'), false);
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 25 * 1024 * 1024 }, // 25MB — Whisper limit
});

// ─── POST /api/voice/transcribe ───────────────────────────────────────────────
const transcribe = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file provided.' });
    }

    const filePath = req.file.path;

    const result = await transcribeAudio(filePath);

    // Clean up uploaded file after transcription
    fs.unlink(filePath, (err) => {
      if (err) logger.warn(`Failed to delete temp audio: ${filePath}`);
    });

    if (!result.text || result.text.trim().length === 0) {
      return res.status(422).json({
        error: 'No speech detected. Please speak clearly and try again.',
      });
    }

    res.json({
      text: result.text.trim(),
      language: result.language,
      duration: result.duration,
    });
  } catch (err) {
    // Clean up on error
    if (req.file?.path) {
      fs.unlink(req.file.path, () => {});
    }
    next(err);
  }
};

// ─── POST /api/voice/synthesize ───────────────────────────────────────────────
const synthesize = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { voiceId } = req.body;
    const text = req.body.text?.trim();

    if (!text) {
      return res.status(400).json({ error: 'Text is required for speech synthesis.' });
    }

    if (text.length > 4096) {
      return res.status(400).json({ error: 'Text too long. Maximum 4096 characters.' });
    }

    const voice = voiceId || req.user?.preferences?.voiceId || 'nova';
    const audioUrl = await textToSpeech(text, voice);

    res.json({ audioUrl });
  } catch (err) {
    next(err);
  }
};

module.exports = { transcribe, synthesize, upload };
