const express = require('express');
const { body } = require('express-validator');
const {
  sendMessage,
  streamMessage,
  getConversations,
  getConversation,
  archiveConversation,
  summarize,
} = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/message', [
  body('content').trim().notEmpty().withMessage('Message content required').isLength({ max: 4000 }),
  body('conversationId').optional().isMongoId().withMessage('Valid conversation ID required'),
  body('inputType').optional().isIn(['text', 'voice']).withMessage('Invalid input type'),
], sendMessage);

router.post('/stream', [
  body('content').trim().notEmpty().isLength({ max: 4000 }),
  body('conversationId').optional().isMongoId().withMessage('Valid conversation ID required'),
], streamMessage);

router.get('/conversations', getConversations);
router.get('/conversations/:id', getConversation);
router.delete('/conversations/:id', archiveConversation);
router.post('/conversations/:id/summarize', summarize);

module.exports = router;
