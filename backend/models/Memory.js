const mongoose = require('mongoose');

const memorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: [2000, 'Memory content too long'],
    },
    type: {
      type: String,
      enum: ['fact', 'preference', 'event', 'emotion', 'goal', 'relationship'],
      default: 'fact',
    },
    importance: {
      type: Number,
      default: 5,
      min: 1,
      max: 10,
    },
    embedding: {
      type: [Number],    // 1536-dimensional embedding vector
      select: false,     // Don't fetch by default (large field)
    },
    tags: [String],
    sourceConversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Conversation',
      default: null,
    },
    lastRecalled: { type: Date, default: null },
    recallCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

memorySchema.index({ user: 1, type: 1 });
memorySchema.index({ user: 1, importance: -1 });
memorySchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('Memory', memorySchema);
