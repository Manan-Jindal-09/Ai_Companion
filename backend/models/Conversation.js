const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ['user', 'assistant', 'system'],
      required: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: [8000, 'Message too long'],
    },
    emotion: {
      detected: { type: String, default: 'neutral' },
      confidence: { type: Number, default: 0, min: 0, max: 1 },
      valence: { type: Number, default: 0, min: -1, max: 1 },   // negative ←→ positive
      arousal: { type: Number, default: 0, min: 0, max: 1 },    // calm ←→ excited
    },
    audioUrl: { type: String, default: null },   // TTS audio file path
    inputType: {
      type: String,
      enum: ['text', 'voice'],
      default: 'text',
    },
    tokens: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const conversationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: 'New Conversation',
      maxlength: [100, 'Title too long'],
    },
    messages: [messageSchema],
    summary: {
      type: String,
      default: null,
    },
    emotionTimeline: [
      {
        emotion: String,
        timestamp: { type: Date, default: Date.now },
        valence: Number,
        arousal: Number,
      },
    ],
    metadata: {
      totalMessages: { type: Number, default: 0 },
      totalTokens: { type: Number, default: 0 },
      dominantEmotion: { type: String, default: 'neutral' },
      sessionDuration: { type: Number, default: 0 }, // minutes
    },
    isArchived: { type: Boolean, default: false },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
conversationSchema.index({ user: 1, createdAt: -1 });
conversationSchema.index({ user: 1, lastMessageAt: -1 });

// ─── Pre-save: Update Metadata ────────────────────────────────────────────────
conversationSchema.pre('save', function (next) {
  if (this.isModified('messages')) {
    this.metadata.totalMessages = this.messages.length;
    this.metadata.totalTokens = this.messages.reduce(
      (sum, m) => sum + (m.tokens || 0), 0
    );
    if (this.messages.length > 0) {
      this.lastMessageAt = this.messages[this.messages.length - 1].createdAt || new Date();
    }
  }
  next();
});

module.exports = mongoose.model('Conversation', conversationSchema);
