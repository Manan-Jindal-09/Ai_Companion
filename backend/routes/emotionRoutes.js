const express = require('express');
const { body } = require('express-validator');
const { protect } = require('../middleware/authMiddleware');
const { detectEmotion } = require('../services/aiService');

const router = express.Router();

router.use(protect);

router.post('/analyze', [
  body('text').trim().notEmpty().withMessage('Text required'),
], async (req, res, next) => {
  try {
    const { text } = req.body;
    const result = await detectEmotion(text);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
