const { validationResult } = require('express-validator');
const { getUserMemories, deleteMemory, storeMemory, searchMemories, backfillMemoriesForUser } = require('../services/memoryService');

// ─── GET /api/memory ──────────────────────────────────────────────────────────
const getMemories = async (req, res, next) => {
  try {
    const { type } = req.query;
    let memories = await getUserMemories(req.user._id, type);
    if (!type && memories.length === 0) {
      await backfillMemoriesForUser(req.user._id);
      memories = await getUserMemories(req.user._id, type);
    }
    res.json({ memories });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/memory/search ──────────────────────────────────────────────────
const searchMemory = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const query = req.body.query?.trim();
    if (!query) return res.status(400).json({ error: 'Search query required.' });

    const results = await searchMemories(req.user._id, query, 10, 0.65);
    res.json({ results });
  } catch (err) {
    next(err);
  }
};

// ─── POST /api/memory ─────────────────────────────────────────────────────────
const createMemory = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { type, importance, tags } = req.body;
    const content = req.body.content?.trim();
    if (!content) return res.status(400).json({ error: 'Memory content required.' });

    const memory = await storeMemory(req.user._id, { content, type, importance, tags });
    if (!memory) return res.status(409).json({ error: 'Duplicate memory.' });

    res.status(201).json({ memory });
  } catch (err) {
    next(err);
  }
};

// ─── DELETE /api/memory/:id ───────────────────────────────────────────────────
const removeMemory = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const memory = await deleteMemory(req.params.id, req.user._id);
    if (!memory) return res.status(404).json({ error: 'Memory not found.' });
    res.json({ message: 'Memory deleted.' });
  } catch (err) {
    next(err);
  }
};

module.exports = { getMemories, searchMemory, createMemory, removeMemory };
