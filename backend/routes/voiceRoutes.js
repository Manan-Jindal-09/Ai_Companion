const express = require('express');
const { body } = require('express-validator');
const { transcribe, synthesize, upload } = require('../controllers/voiceController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/transcribe', upload.single('audio'), transcribe);

router.post('/synthesize', [
  body('text').trim().notEmpty().withMessage('Text is required').isLength({ max: 4096 }),
  body('voiceId').optional().isString().trim().isLength({ min: 1, max: 128 }),
], synthesize);

module.exports = router;
