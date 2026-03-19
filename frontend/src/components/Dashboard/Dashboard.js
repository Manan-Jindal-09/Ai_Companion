import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Area,
  AreaChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { dashboardAPI } from '../../services/api';
import { capitalize, getEmotionConfig, getErrorMessage } from '../../utils/helpers';
import styles from './Dashboard.module.css';

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] },
});

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');

    dashboardAPI.getOverview()
      .then(({ data: nextData }) => setData(nextData))
      .catch((requestError) => {
        setError(getErrorMessage(requestError));
        setData(null);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <LoadingSkeleton />;

  if (!data) {
    return (
      <div className={styles.page}>
        <div className={styles.inner}>
          <div className={styles.errorState}>{error || 'Could not load insights.'}</div>
        </div>
      </div>
    );
  }

  const {
    overview,
    emotionBreakdown,
    moodTrend,
    moodTrendGranularity = 'daily',
  } = data;

  const stats = [
    { label: 'Conversations', value: overview.totalConversations, marker: '01' },
    { label: 'This week', value: overview.conversationsThisWeek, marker: '02' },
    { label: 'Memories stored', value: overview.totalMemories, marker: '03' },
    { label: 'Day streak', value: overview.streakDays, marker: '04' },
  ];

  const moodChartData = moodTrend.map((point) => ({
    date: moodTrendGranularity === 'intraday'
      ? new Date(point.timestamp).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
      : new Date(point.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    mood: parseFloat(((((point.avgValence || 0) + 1) / 2) * 100).toFixed(1)),
  }));

  const pieData = [...emotionBreakdown]
    .sort((a, b) => b.count - a.count)
    .slice(0, 7);

  const dominantConfig = getEmotionConfig(overview.dominantEmotion);

  return (
    <div className={styles.page} data-glow="blue">
      <div className={styles.pageGlowOne} />
      <div className={styles.pageGlowTwo} />

      <div className={styles.inner}>
        <motion.div className={styles.hero} {...fadeUp(0)}>
          <div className={styles.heroCopy}>
            <span className={styles.kicker}>Mood intelligence</span>
            <h1 className={styles.title}>Your emotional command center.</h1>
            <p className={styles.subtitle}>
              Read your rhythm over time, understand what Aria is learning, and spot the patterns shaping your days.
            </p>
          </div>

          <div className={styles.dominantEmotion} style={{ '--ec': dominantConfig.color }}>
            <span className={styles.dominantEmoji}>{dominantConfig.emoji}</span>
            <div>
              <div className={styles.dominantLabel}>Dominant mood</div>
              <div className={styles.dominantValue}>{capitalize(overview.dominantEmotion)}</div>
            </div>
          </div>
        </motion.div>

        <div className={styles.statsGrid}>
          {stats.map((stat, index) => (
            <motion.div key={stat.label} className={styles.statCard} {...fadeUp(0.05 * index)}>
              <span className={styles.statMarker}>{stat.marker}</span>
              <div className={styles.statValue}>{stat.value}</div>
              <div className={styles.statLabel}>{stat.label}</div>
            </motion.div>
          ))}
        </div>

        <div className={styles.chartsRow}>
          <motion.div className={styles.chartCard} {...fadeUp(0.18)}>
            <div className={styles.chartHeader}>
              <div>
                <h2 className={styles.chartTitle}>Mood trend</h2>
                <p className={styles.chartSubtitle}>
                  {moodTrendGranularity === 'intraday'
                    ? 'Same-day emotional motion'
                    : 'Positivity score over time'}
                </p>
              </div>
              <span className={styles.chartBadge}>
                {moodTrendGranularity === 'intraday' ? 'Today' : 'Timeline'}
              </span>
            </div>

            {moodChartData.length > 0 ? (
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={moodChartData} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="moodGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8cf0ff" stopOpacity={0.36} />
                      <stop offset="45%" stopColor="#b383ff" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="#ff92dd" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <XAxis dataKey="date" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--glass-panel-strong)',
                      border: '1px solid var(--glass-border-soft)',
                      borderRadius: 16,
                      color: 'var(--text-primary)',
                    }}
                    formatter={(value) => [`${value}%`, 'Mood']}
                  />
                  <Area
                    type="monotone"
                    dataKey="mood"
                    stroke="#8cf0ff"
                    strokeWidth={2.5}
                    fill="url(#moodGrad)"
                    dot={moodChartData.length === 1 ? { r: 4, fill: '#ff92dd' } : false}
                    activeDot={{ r: 4, fill: '#ff92dd' }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className={styles.noData}>Chat a little more to reveal your mood curve.</div>
            )}
          </motion.div>

          <motion.div className={styles.chartCard} {...fadeUp(0.24)}>
            <div className={styles.chartHeader}>
              <div>
                <h2 className={styles.chartTitle}>Emotion mix</h2>
                <p className={styles.chartSubtitle}>Signals from recent conversations</p>
              </div>
              <span className={styles.chartBadge}>30 days</span>
            </div>

            {pieData.length > 0 ? (
              <div className={styles.pieWrap}>
                <ResponsiveContainer width="52%" height={220}>
                  <PieChart>
                    <Pie data={pieData} dataKey="count" cx="50%" cy="50%" innerRadius={56} outerRadius={84} paddingAngle={3}>
                      {pieData.map((entry) => (
                        <Cell key={entry.emotion} fill={getEmotionConfig(entry.emotion).color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: 'var(--glass-panel-strong)',
                        border: '1px solid var(--glass-border-soft)',
                        borderRadius: 16,
                        color: 'var(--text-primary)',
                      }}
                      formatter={(value, _name, payload) => [value, capitalize(payload.payload.emotion)]}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className={styles.legend}>
                  {pieData.map((entry) => {
                    const config = getEmotionConfig(entry.emotion);

                    return (
                      <div key={entry.emotion} className={styles.legendItem}>
                        <span className={styles.legendDot} style={{ background: config.color }} />
                        <span className={styles.legendLabel}>
                          {config.emoji} {capitalize(entry.emotion)}
                        </span>
                        <span className={styles.legendCount}>{entry.count}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className={styles.noData}>No emotion data yet.</div>
            )}
          </motion.div>
        </div>

        <motion.div {...fadeUp(0.3)}>
          <div className={styles.sectionHead}>
            <h2 className={styles.sectionTitle}>Reflections</h2>
            <p className={styles.sectionSubtitle}>A quick read of the momentum inside your conversations.</p>
          </div>

          <div className={styles.insightGrid}>
            <InsightCard
              marker="A"
              title="Consistency signal"
              text={overview.conversationsThisWeek > 3
                ? 'You checked in often this week. That consistency makes the companion feel dramatically more personal.'
                : 'Short daily check-ins will make your emotional timeline and memory system far more useful.'}
            />
            <InsightCard
              marker="M"
              title="Memory growth"
              text={overview.totalMemories > 0
                ? `Aria has already stored ${overview.totalMemories} memories. That means future responses can feel more contextual and grounded.`
                : 'As you keep sharing goals, stressors, and preferences, the memory layer will start shaping your conversations.'}
            />
            <InsightCard
              marker="E"
              title="Emotional weather"
              text={`Your dominant tone lately is ${dominantConfig.emoji} ${overview.dominantEmotion}. Aria can use that to respond more gently, more directly, or more practically.`}
            />
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function InsightCard({ marker, title, text }) {
  return (
    <div className={styles.insightCard}>
      <div className={styles.insightMarker}>{marker}</div>
      <div className={styles.insightTitle}>{title}</div>
      <div className={styles.insightText}>{text}</div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <div className="skeleton" style={{ width: '18rem', height: '6rem', marginBottom: '1rem' }} />
        <div className={styles.statsGrid}>
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="skeleton" style={{ height: '8.4rem' }} />
          ))}
        </div>
      </div>
    </div>
  );
}
