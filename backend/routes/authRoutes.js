const express = require('express');
const { body } = require('express-validator');
const { register, login, getMe, updatePreferences } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 50 }),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters'),
], register);

router.post('/login', [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], login);

router.get('/me', protect, getMe);
router.put('/preferences', protect, [
  body('aiPersonality').optional().isIn(['empathetic', 'motivational', 'analytical', 'playful', 'calm']),
  body('voiceId').optional().isString().trim().isLength({ min: 1, max: 128 }),
  body('language').optional().isString().trim().isLength({ min: 2, max: 10 }),
  body('autoSpeak').optional().isBoolean(),
  body('theme').optional().isIn(['dark', 'light', 'auto', 'cinematic']),
], updatePreferences);

module.exports = router;
