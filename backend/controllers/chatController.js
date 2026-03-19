const Conversation = require('../models/Conversation');
const { validationResult } = require('express-validator');
const {
  generateChatResponse,
  detectEmotion,
  summarizeConversation,
  extractMemories,
  textToSpeech,
} = require('../services/aiService');
const { searchMemories, storeMemory, buildMemoryContext } = require('../services/memoryService');
const logger = require('../config/logger');
const { getAiErrorResponse } = require('../middleware/errorMiddleware');

const DEFAULT_EMOTION = {
  emotion: 'neutral',
  confidence: 0.5,
  valence: 0,
  arousal: 0.3,
  reasoning: 'AI services unavailable; using local fallback.',
};

const buildLocalFallbackReply = (content, firstName = 'there') => {
  const normalized = content.toLowerCase();
  const isCrisis =
    /suicid|kill myself|end my life|self harm|self-harm|want to die|don't want to live/i.test(normalized);
  const isDistressed =
    /stress|stressed|anxious|worried|overwhelmed|pressur|sad|scared|panic|bad day|rough day|having a bad day|not good|terrible day|upset/i.test(normalized);
  const isLonely =
    /lonely|alone|no friends|don't have.*friends|dont have.*friends|few friends|not many friends|nobody|no one/i.test(normalized);
  const isGreeting =
    /^(hi|hello|hey|yo|what'?s up|whats up|good morning|good evening|good afternoon)\b/i.test(normalized.trim());
  const isSelfWorth =
    /hate myself|worthless|useless|nobody likes me|i am a failure|i'm a failure|not good enough/i.test(normalized);
  const isSchoolConflict =
    /prof|professor|teacher|class|school|college|university|exam|assignment|grade|grades|lecture|campus/i.test(normalized);
  const isStudyGoal =
    /study|studying|learn|revision|revise|good marks|good grade|top marks|exam prep|prepare for exam|focus on studies|pass the exam|improve marks/i.test(normalized);

  if (isCrisis) {
    return `I'm really sorry you're carrying this, ${firstName}. If you might act on these thoughts or feel unsafe right now, call or text 988 immediately, or tell someone physically near you right now and stay with them. If you can, move away from anything you could use to hurt yourself. I'm still here with you, and we can focus on one small next step together.`;
  }

  if (isSelfWorth) {
    return `${firstName}, that sounds really painful. Feeling this way does not mean those thoughts are true. Right now, be gentle with yourself and tell me one thing that hurt today, because the goal is not to solve your whole life at once, just to understand the next piece together.`;
  }

  if (isLonely) {
    return `${firstName}, that can feel really isolating. Having only a few friends does not mean something is wrong with you, and a lot of people quietly struggle with this more than they admit. Is the harder part that you feel alone day to day, or that you feel unseen even when people are around?`;
  }

  if (isDistressed) {
    if (isSchoolConflict) {
      return `${firstName}, that sounds frustrating. A good next step is to separate what happened from what you can do about it: write down exactly what was said, what outcome you want now, and whether you want to email your professor, ask for a short meeting, or just cool off first. If you want, send me the details and I'll help you draft the message.`;
    }

    return `${firstName}, what you're describing sounds heavy, and you do not have to carry it all at once. A practical next step is to name the problem in one sentence, then list one thing you can change today and one thing you cannot. If you want, send me the details and I'll help you turn it into a small plan.`;
  }

  if (isStudyGoal) {
    return `${firstName}, let’s turn this into a simple study plan. Pick one subject, study for 25 minutes, then take a 5 minute break, and repeat three times. Start with the topics you find hardest, solve a few practice questions, and end by writing down the three mistakes you want to avoid in the exam. If you tell me the subject, I can make you a more exact plan.`;
  }

  if (isGreeting) {
    return `I'm here with you, ${firstName}. What's been sitting on your mind today?`;
  }

  return `${firstName}, let's make this practical. Tell me what happened, what outcome you want, and what is blocking you right now. I can help you break it into a simple next step.`;
};

const buildAiReply = async ({ content, aiPersonality, userId, conversation, firstName, streaming = false }) => {
  const recentMessages = conversation.messages
    .slice(-10)
    .map((message) => ({ role: message.role, content: message.content }));
  recentMessages.push({ role: 'user', content });

  let emotionData = DEFAULT_EMOTION;
  let relevantMemories = [];
  let memoryContext = '';

  try {
    emotionData = await detectEmotion(content);
    logger.info(`Emotion detected: ${emotionData.emotion} (${(emotionData.confidence * 100).toFixed(0)}%)`);
  } catch (err) {
    logger.warn(`Emotion detection failed, continuing without it: ${err.message}`);
  }

  try {
    relevantMemories = await searchMemories(userId, content, streaming ? 3 : 5);
    memoryContext = buildMemoryContext(relevantMemories);
  } catch (err) {
    logger.warn(`Memory search failed, continuing without it: ${err.message}`);
  }

  try {
    const aiResult = await generateChatResponse({
      messages: recentMessages,
      personality: aiPersonality,
      detectedEmotion: emotionData.emotion,
      memoryContext,
      streaming,
    });

    return { emotionData, relevantMemories, aiResult, usedFallback: false };
  } catch (aiErr) {
    logger.warn(`${streaming ? 'Streaming ' : ''}AI fallback engaged: ${aiErr.message}`);
    const fallbackText = buildLocalFallbackReply(content, firstName);

    return {
      emotionData: DEFAULT_EMOTION,
      relevantMemories: [],
      aiResult: streaming
        ? (async function* () {
            yield { choices: [{ delta: { content: fallbackText } }] };
          })()
        : {
            content: fallbackText,
            tokens: Math.ceil(fallbackText.length / 4),
          },
      usedFallback: true,
    };
  }
};

const queueMemoryExtraction = (conversation, userId) => {
  setImmediate(async () => {
    try {
      const recentUserMessages = conversation.messages
        .filter((message) => message.role === 'user')
        .slice(-3)
        .map((message) => ({ role: message.role, content: message.content }));

      const transcript = recentUserMessages.map((message) => message.content).join('\n').trim();
      if (transcript.length < 15) {
        return;
      }

      const memories = await extractMemories(recentUserMessages);
      for (const memory of memories) {
        await storeMemory(userId, { ...memory, sourceConversation: conversation._id });
      }
    } catch (err) {
      logger.warn(`Background memory extraction failed: ${err.message}`);
    }
  });
};

const sendMessage = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { conversationId, content, inputType = 'text' } = req.body;
    const userId = req.user._id;
    const { aiPersonality = 'empathetic', voiceId, autoSpeak } = req.user.preferences;
    const normalizedContent = content?.trim();

    if (!normalizedContent) {
      return res.status(400).json({ error: 'Message content is required.' });
    }

    let conversation;
    if (conversationId) {
      conversation = await Conversation.findOne({ _id: conversationId, user: userId });
      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    } else {
      conversation = await Conversation.create({
        user: userId,
        title: normalizedContent.substring(0, 60) + (normalizedContent.length > 60 ? '...' : ''),
      });
    }

    const { emotionData, relevantMemories, aiResult, usedFallback } = await buildAiReply({
      content: normalizedContent,
      aiPersonality,
      userId,
      conversation,
      firstName: req.user?.name?.split(' ')[0],
    });

    let audioUrl = null;
    if (!usedFallback && autoSpeak !== false) {
      try {
        audioUrl = await textToSpeech(aiResult.content, voiceId);
      } catch (ttsErr) {
        logger.warn(`TTS failed (non-fatal): ${ttsErr.message}`);
      }
    }

    const userMessage = {
      role: 'user',
      content: normalizedContent,
      inputType,
      emotion: {
        detected: emotionData.emotion,
        confidence: emotionData.confidence,
        valence: emotionData.valence,
        arousal: emotionData.arousal,
      },
      tokens: Math.ceil(normalizedContent.length / 4),
    };

    const assistantMessage = {
      role: 'assistant',
      content: aiResult.content,
      audioUrl,
      tokens: aiResult.tokens || Math.ceil(aiResult.content.length / 4),
    };

    conversation.messages.push(userMessage, assistantMessage);
    conversation.emotionTimeline.push({
      emotion: emotionData.emotion,
      valence: emotionData.valence,
      arousal: emotionData.arousal,
    });

    await conversation.save();

    queueMemoryExtraction(conversation, userId);

    res.json({
      conversationId: conversation._id,
      userMessage: {
        ...userMessage,
        _id: conversation.messages[conversation.messages.length - 2]._id,
        createdAt: new Date(),
      },
      assistantMessage: {
        ...assistantMessage,
        _id: conversation.messages[conversation.messages.length - 1]._id,
        createdAt: new Date(),
      },
      emotion: emotionData,
      memoryUsed: relevantMemories.length > 0,
    });
  } catch (err) {
    next(err);
  }
};

const streamMessage = async (req, res, next) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Validation failed', details: errors.array() });
    }

    const { conversationId, content } = req.body;
    const userId = req.user._id;
    const { aiPersonality = 'empathetic' } = req.user.preferences;
    const normalizedContent = content?.trim();

    if (!normalizedContent) {
      return res.status(400).json({ error: 'Message content is required.' });
    }

    let conversation;
    if (conversationId) {
      conversation = await Conversation.findOne({ _id: conversationId, user: userId });
      if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    } else {
      conversation = await Conversation.create({
        user: userId,
        title: normalizedContent.substring(0, 60),
      });
    }

    const { emotionData, aiResult } = await buildAiReply({
      content: normalizedContent,
      aiPersonality,
      userId,
      conversation,
      firstName: req.user?.name?.split(' ')[0],
      streaming: true,
    });

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Conversation-Id', conversation._id.toString());
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ type: 'meta', conversationId: conversation._id, emotion: emotionData })}\n\n`);

    let fullContent = '';
    for await (const chunk of aiResult) {
      const delta = chunk.choices[0]?.delta?.content || '';
      if (delta) {
        fullContent += delta;
        res.write(`data: ${JSON.stringify({ type: 'delta', content: delta })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
    res.end();

    setImmediate(async () => {
      try {
        conversation.messages.push(
          { role: 'user', content: normalizedContent, emotion: emotionData },
          { role: 'assistant', content: fullContent }
        );
        conversation.emotionTimeline.push({ emotion: emotionData.emotion, ...emotionData });
        await conversation.save();
        queueMemoryExtraction(conversation, userId);
      } catch (err) {
        logger.error(`Stream persist error: ${err.message}`);
      }
    });
  } catch (err) {
    const aiError = getAiErrorResponse(err, req.originalUrl);
    if (!res.headersSent) return next(err);
    res.write(`data: ${JSON.stringify({ type: 'error', message: aiError?.error || err.message })}\n\n`);
    res.end();
  }
};

const getConversations = async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const conversations = await Conversation.find({
      user: req.user._id,
      isArchived: false,
    })
      .sort({ lastMessageAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('title metadata lastMessageAt createdAt');

    const total = await Conversation.countDocuments({
      user: req.user._id,
      isArchived: false,
    });

    res.json({ conversations, total, page, totalPages: Math.ceil(total / limit) });
  } catch (err) {
    next(err);
  }
};

const getConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ conversation });
  } catch (err) {
    next(err);
  }
};

const archiveConversation = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { isArchived: true },
      { new: true }
    );
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ message: 'Conversation archived.' });
  } catch (err) {
    next(err);
  }
};

const summarize = async (req, res, next) => {
  try {
    const conversation = await Conversation.findOne({
      _id: req.params.id,
      user: req.user._id,
    });
    if (!conversation) return res.status(404).json({ error: 'Conversation not found.' });

    const summary = await summarizeConversation(conversation.messages);
    conversation.summary = summary;
    await conversation.save();

    res.json({ summary });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  sendMessage,
  streamMessage,
  getConversations,
  getConversation,
  archiveConversation,
  summarize,
};
