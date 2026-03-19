const Memory = require('../models/Memory');
const Conversation = require('../models/Conversation');
const { generateEmbedding } = require('./aiService');
const { extractMemories } = require('./aiService');
const logger = require('../config/logger');

// ─── Cosine Similarity ────────────────────────────────────────────────────────
const cosineSimilarity = (a, b) => {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
};

// ─── Store a Memory ───────────────────────────────────────────────────────────
const storeMemory = async (userId, { content, type = 'fact', importance = 5, sourceConversation = null, tags = [] }) => {
  try {
    // Check for near-duplicate (simple text similarity)
    const existing = await Memory.find({ user: userId, isActive: true })
      .select('content')
      .limit(100);

    const isDuplicate = existing.some(
      (m) => m.content.toLowerCase().trim() === content.toLowerCase().trim()
    );
    if (isDuplicate) return null;

    const embedding = await generateEmbedding(content, 'RETRIEVAL_DOCUMENT');

    const memory = await Memory.create({
      user: userId,
      content,
      type,
      importance,
      embedding,
      tags,
      sourceConversation,
    });

    logger.info(`Memory stored for user ${userId}: "${content.substring(0, 50)}..."`);
    return memory;
  } catch (err) {
    logger.error(`Error storing memory: ${err.message}`);
    return null;
  }
};

// ─── Semantic Search ──────────────────────────────────────────────────────────
const searchMemories = async (userId, query, topK = 5, threshold = 0.72) => {
  try {
    const queryEmbedding = await generateEmbedding(query, 'RETRIEVAL_QUERY');

    // Fetch all active memories with embeddings
    const memories = await Memory.find({ user: userId, isActive: true })
      .select('+embedding')
      .lean();

    if (memories.length === 0) return [];

    // Score by cosine similarity
    const scored = memories
      .filter((m) => m.embedding && m.embedding.length > 0)
      .map((m) => ({
        ...m,
        score: cosineSimilarity(queryEmbedding, m.embedding),
      }))
      .filter((m) => m.score >= threshold)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    // Update recall stats
    if (scored.length > 0) {
      const ids = scored.map((m) => m._id);
      await Memory.updateMany(
        { _id: { $in: ids } },
        { $inc: { recallCount: 1 }, $set: { lastRecalled: new Date() } }
      );
    }

    return scored.map(({ embedding, ...m }) => m); // strip embedding from response
  } catch (err) {
    logger.error(`Error searching memories: ${err.message}`);
    return [];
  }
};

// ─── Get All Memories ─────────────────────────────────────────────────────────
const getUserMemories = async (userId, type = null) => {
  const query = { user: userId, isActive: true };
  if (type) query.type = type;

  return Memory.find(query)
    .sort({ importance: -1, createdAt: -1 })
    .select('-embedding')
    .limit(50);
};

// ─── Delete Memory ────────────────────────────────────────────────────────────
const deleteMemory = async (memoryId, userId) => {
  return Memory.findOneAndUpdate(
    { _id: memoryId, user: userId },
    { isActive: false },
    { new: true }
  );
};

// ─── Build Memory Context String for Prompts ──────────────────────────────────
const buildMemoryContext = (memories) => {
  if (!memories || memories.length === 0) return '';
  return memories
    .map((m) => `[${m.type.toUpperCase()}] ${m.content}`)
    .join('\n');
};

const backfillMemoriesForUser = async (userId) => {
  try {
    const existingCount = await Memory.countDocuments({ user: userId, isActive: true });
    if (existingCount > 0) return 0;

    const conversations = await Conversation.find({ user: userId })
      .sort({ updatedAt: -1 })
      .limit(12)
      .select('messages')
      .lean();

    let storedCount = 0;

    for (const conversation of conversations) {
      const recentUserMessages = (conversation.messages || [])
        .filter((message) => message.role === 'user' && message.content)
        .slice(-3)
        .map((message) => ({ role: 'user', content: message.content }));

      const transcript = recentUserMessages.map((message) => message.content).join('\n').trim();
      if (transcript.length < 15) continue;

      const extracted = await extractMemories(recentUserMessages);
      for (const memory of extracted) {
        const stored = await storeMemory(userId, { ...memory, sourceConversation: conversation._id });
        if (stored) storedCount += 1;
      }

      if (storedCount >= 12) break;
    }

    if (storedCount > 0) {
      logger.info(`Backfilled ${storedCount} memories for user ${userId}`);
    }

    return storedCount;
  } catch (err) {
    logger.warn(`Memory backfill failed for user ${userId}: ${err.message}`);
    return 0;
  }
};

module.exports = {
  storeMemory,
  searchMemories,
  getUserMemories,
  deleteMemory,
  buildMemoryContext,
  backfillMemoriesForUser,
};
