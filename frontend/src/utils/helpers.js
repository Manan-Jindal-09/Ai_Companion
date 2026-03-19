import { formatDistanceToNow, format, isToday, isYesterday } from 'date-fns';

// ── Date formatting ────────────────────────────────────────────────────────
export const formatMessageTime = (date) => {
  const d = new Date(date);
  return format(d, 'h:mm a');
};

export const formatConversationDate = (date) => {
  const d = new Date(date);
  if (isToday(d))     return `Today at ${format(d, 'h:mm a')}`;
  if (isYesterday(d)) return `Yesterday at ${format(d, 'h:mm a')}`;
  return format(d, 'MMM d, yyyy');
};

export const formatRelativeTime = (date) =>
  formatDistanceToNow(new Date(date), { addSuffix: true });

// ── Emotion helpers ────────────────────────────────────────────────────────
export const EMOTION_CONFIG = {
  happy:       { emoji: '😊', color: '#fbbf24', label: 'Happy' },
  sad:         { emoji: '😢', color: '#60a5fa', label: 'Sad' },
  angry:       { emoji: '😠', color: '#f87171', label: 'Angry' },
  anxious:     { emoji: '😰', color: '#fb923c', label: 'Anxious' },
  excited:     { emoji: '🤩', color: '#34d399', label: 'Excited' },
  neutral:     { emoji: '😐', color: '#94a3b8', label: 'Neutral' },
  frustrated:  { emoji: '😤', color: '#f97316', label: 'Frustrated' },
  lonely:      { emoji: '🥺', color: '#818cf8', label: 'Lonely' },
  grateful:    { emoji: '🙏', color: '#a3e635', label: 'Grateful' },
  overwhelmed: { emoji: '😵', color: '#e879f9', label: 'Overwhelmed' },
};

export const getEmotionConfig = (emotion) =>
  EMOTION_CONFIG[emotion] || EMOTION_CONFIG.neutral;

// ── String helpers ─────────────────────────────────────────────────────────
export const truncate = (str, maxLen = 60) =>
  str?.length > maxLen ? str.substring(0, maxLen) + '…' : str;

export const capitalize = (str) =>
  str ? str.charAt(0).toUpperCase() + str.slice(1) : '';

// ── Duration formatter ─────────────────────────────────────────────────────
export const formatDuration = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

// ── Debounce ───────────────────────────────────────────────────────────────
export const debounce = (fn, ms) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
};

// ── Error message extractor ────────────────────────────────────────────────
export const getErrorMessage = (err) => {
  if (err?.message === 'Network Error') {
    return 'Backend unavailable. Make sure the server is running on http://localhost:5000.';
  }

  return err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    'Something went wrong. Please try again.';
};

// ── Memory type icons ──────────────────────────────────────────────────────
export const MEMORY_TYPE_CONFIG = {
  fact:         { icon: '💡', color: '#fbbf24', label: 'Fact' },
  preference:   { icon: '⭐', color: '#c084fc', label: 'Preference' },
  event:        { icon: '📅', color: '#60a5fa', label: 'Event' },
  emotion:      { icon: '❤️', color: '#f87171', label: 'Emotion' },
  goal:         { icon: '🎯', color: '#34d399', label: 'Goal' },
  relationship: { icon: '👥', color: '#818cf8', label: 'Relationship' },
};
