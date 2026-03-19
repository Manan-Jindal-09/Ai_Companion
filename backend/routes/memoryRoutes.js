const express = require('express');
const { body, param } = require('express-validator');
const { getMemories, searchMemory, createMemory, removeMemory } = require('../controllers/memoryController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getMemories);
router.post('/search', [body('query').trim().notEmpty().withMessage('Query is required')], searchMemory);
router.post('/', [
  body('content').trim().notEmpty().withMessage('Memory content is required').isLength({ max: 2000 }),
  body('type').optional().isIn(['fact', 'preference', 'event', 'emotion', 'goal', 'relationship']),
  body('importance').optional().isInt({ min: 1, max: 10 }),
  body('tags').optional().isArray({ max: 20 }),
], createMemory);
router.delete('/:id', [param('id').isMongoId().withMessage('Valid memory ID required')], removeMemory);

module.exports = router;
