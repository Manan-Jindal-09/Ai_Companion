const Conversation = require('../models/Conversation');
const Memory = require('../models/Memory');

const DAY_MS = 24 * 60 * 60 * 1000;

const toIsoDay = (date) => new Date(date).toISOString().split('T')[0];

const toIntradayBucket = (date) => {
  const bucketDate = new Date(date);
  bucketDate.setMinutes(0, 0, 0);
  bucketDate.setHours(Math.floor(bucketDate.getHours() / 2) * 2);
  return bucketDate.toISOString();
};

const buildMoodTrend = (emotionPoints) => {
  if (!emotionPoints.length) {
    return { moodTrend: [], moodTrendGranularity: 'daily' };
  }

  const dailyMood = {};
  emotionPoints.forEach(({ valence, timestamp }) => {
    const day = toIsoDay(timestamp);
    if (!dailyMood[day]) dailyMood[day] = { sum: 0, count: 0 };
    dailyMood[day].sum += valence || 0;
    dailyMood[day].count += 1;
  });

  const dailyTrend = Object.entries(dailyMood)
    .map(([date, { sum, count }]) => ({ date, avgValence: sum / count }))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-30);

  if (dailyTrend.length > 1 || emotionPoints.length === 1) {
    return { moodTrend: dailyTrend, moodTrendGranularity: 'daily' };
  }

  const intradayMood = {};
  emotionPoints.forEach(({ valence, timestamp }) => {
    const bucket = toIntradayBucket(timestamp);
    if (!intradayMood[bucket]) intradayMood[bucket] = { sum: 0, count: 0 };
    intradayMood[bucket].sum += valence || 0;
    intradayMood[bucket].count += 1;
  });

  const intradayTrend = Object.entries(intradayMood)
    .map(([timestamp, { sum, count }]) => ({ timestamp, avgValence: sum / count }))
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .slice(-12);

  return { moodTrend: intradayTrend, moodTrendGranularity: 'intraday' };
};

const getOverview = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const now = new Date();
    const thirtyDaysAgo = new Date(now - (30 * DAY_MS));
    const sevenDaysAgo = new Date(now - (7 * DAY_MS));

    const [totalConvos, recentConvos, totalMemories, allEmotions] = await Promise.all([
      Conversation.countDocuments({ user: userId }),
      Conversation.countDocuments({ user: userId, createdAt: { $gte: sevenDaysAgo } }),
      Memory.countDocuments({ user: userId, isActive: true }),
      Conversation.find({ user: userId, createdAt: { $gte: thirtyDaysAgo } })
        .select('emotionTimeline createdAt lastMessageAt')
        .lean(),
    ]);

    const emotionPoints = allEmotions.flatMap((conversation) =>
      (conversation.emotionTimeline || []).map((entry) => ({
        ...entry,
        timestamp: entry.timestamp || conversation.lastMessageAt || conversation.createdAt,
      }))
    );

    const emotionCounts = {};
    emotionPoints.forEach(({ emotion }) => {
      if (!emotion) return;
      emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;
    });

    const dominantEmotion = Object.entries(emotionCounts)
      .sort((a, b) => b[1] - a[1])[0]?.[0] || 'neutral';

    const { moodTrend, moodTrendGranularity } = buildMoodTrend(emotionPoints);

    const conversationDates = await Conversation.find({ user: userId })
      .sort({ createdAt: -1 })
      .select('createdAt')
      .lean();

    let streak = 0;
    const uniqueDays = [...new Set(conversationDates.map((conversation) => new Date(conversation.createdAt).toDateString()))];

    for (let i = 0; i < uniqueDays.length; i += 1) {
      const expected = new Date(Date.now() - (i * DAY_MS)).toDateString();
      if (uniqueDays[i] === expected) streak += 1;
      else break;
    }

    res.json({
      overview: {
        totalConversations: totalConvos,
        conversationsThisWeek: recentConvos,
        totalMemories,
        dominantEmotion,
        streakDays: streak,
      },
      emotionBreakdown: Object.entries(emotionCounts).map(([emotion, count]) => ({ emotion, count })),
      moodTrend,
      moodTrendGranularity,
    });
  } catch (err) {
    next(err);
  }
};

const getEmotionHistory = async (req, res, next) => {
  try {
    const days = Number.parseInt(req.query.days, 10) || 7;
    const since = new Date(Date.now() - (days * DAY_MS));

    const conversations = await Conversation.find({
      user: req.user._id,
      createdAt: { $gte: since },
    })
      .select('emotionTimeline createdAt')
      .lean();

    const timeline = conversations
      .flatMap((conversation) =>
        (conversation.emotionTimeline || []).map((entry) => ({
          ...entry,
          timestamp: entry.timestamp || conversation.createdAt,
        }))
      )
      .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

    res.json({ timeline, days });
  } catch (err) {
    next(err);
  }
};

module.exports = { getOverview, getEmotionHistory };
