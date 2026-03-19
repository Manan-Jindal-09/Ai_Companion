import React, { useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useChat } from '../../contexts/ChatContext';
import { useAuth } from '../../contexts/AuthContext';
import MessageBubble from './MessageBubble';
import ChatInput from './ChatInput';
import EmotionIndicator from './EmotionIndicator';
import styles from './ChatPage.module.css';

const STARTERS = [
  'Help me settle my mind',
  'I want a practical next step',
  'Reflect on my day with me',
  'Give me something grounding',
];

export default function ChatPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const {
    activeConversation,
    messages,
    sending,
    streaming,
    streamingContent,
    currentEmotion,
    openConversation,
    newConversation,
    error,
  } = useChat();
  const listRef = useRef(null);
  const firstName = user?.name?.split(' ')[0] || 'there';
  const signalCards = [
    {
      label: 'Session',
      value: activeConversation?._id ? 'Context loaded' : 'Fresh space',
      accent: styles.signalCyan,
    },
    {
      label: 'Response mode',
      value: streaming || sending ? 'Live composing' : 'Ready to respond',
      accent: styles.signalPurple,
    },
    {
      label: 'Presence',
      value: currentEmotion ? `${currentEmotion} tone` : 'Calm baseline',
      accent: styles.signalGold,
    },
  ];

  useEffect(() => {
    if (id) {
      openConversation(id).catch(() => {});
    } else {
      newConversation();
    }
  }, [id]); // eslint-disable-line

  useEffect(() => {
    const container = listRef.current;
    if (!container) return;

    const nextTop = messages.length === 0 && !streamingContent
      ? 0
      : container.scrollHeight;

    container.scrollTo({
      top: nextTop,
      behavior: messages.length > 0 || streamingContent ? 'smooth' : 'auto',
    });
  }, [messages, streamingContent]);

  const isNewChat = messages.length === 0;

  return (
    <div className={styles.page} data-glow="cyan">
      <div className={styles.pageGlowOne} />
      <div className={styles.pageGlowTwo} />

      <div className={styles.shell}>
        <div className={styles.topBar}>
          <div className={styles.heroPanel}>
            <div className={styles.heroCopy}>
              <span className={styles.kicker}>Conversation lounge</span>
              <h1 className={styles.title}>A softer interface for real conversation.</h1>
              <p className={styles.subtitle}>
                Move between voice, text, memory, and reflection without breaking the calm.
              </p>
            </div>

            <div className={styles.heroActions}>
              <div className={styles.statusCard}>
                <span className={styles.statusLabel}>Session mode</span>
                <strong>Live emotional support</strong>
              </div>
              {currentEmotion && (
                <div className={styles.emotionBar}>
                  <EmotionIndicator emotion={currentEmotion} />
                </div>
              )}
            </div>
          </div>

          <div className={styles.signalGrid}>
            {signalCards.map((signal) => (
              <div key={signal.label} className={`${styles.signalCard} ${signal.accent}`}>
                <span className={styles.signalLabel}>{signal.label}</span>
                <strong className={styles.signalValue}>{signal.value}</strong>
              </div>
            ))}
          </div>
        </div>

        <section className={styles.chatPanel}>
          <div className={styles.messageArea} ref={listRef}>
            {isNewChat && !sending && (
              <motion.div
                className={styles.welcome}
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              >
                <div className={styles.welcomeOrb} />
                <div className={styles.ariaAvatar}>
                  <svg viewBox="0 0 48 48" fill="none" width="40" height="40">
                    <circle cx="24" cy="24" r="22" stroke="url(#wg)" strokeWidth="1.5" />
                    <path d="M16 24c0-4.4 3.6-8 8-8s8 3.6 8 8-3.6 8-8 8" stroke="url(#wg)" strokeWidth="1.5" strokeLinecap="round" />
                    <circle cx="24" cy="24" r="4" fill="url(#wg)" />
                    <defs>
                      <linearGradient id="wg" x1="0" y1="0" x2="48" y2="48" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#8cf0ff" />
                        <stop offset="1" stopColor="#ff92dd" />
                      </linearGradient>
                    </defs>
                  </svg>
                </div>
                <span className={styles.welcomeEyebrow}>Private, emotionally aware space</span>
                <h2 className={styles.welcomeTitle}>Hi {firstName}, I&apos;m Aria.</h2>
                <p className={styles.welcomeSubtitle}>
                  I am here to listen, help you think clearly, and make the next step feel lighter.
                </p>
                <div className={styles.starterGrid}>
                  {STARTERS.map((starter) => (
                    <StarterChip key={starter} text={starter} />
                  ))}
                </div>
              </motion.div>
            )}

            <AnimatePresence initial={false}>
              {messages.map((message, index) => (
                <motion.div
                  key={message._id || index}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  <MessageBubble message={message} isLast={index === messages.length - 1} />
                </motion.div>
              ))}
            </AnimatePresence>

            {streaming && streamingContent && (
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
                <MessageBubble
                  message={{ role: 'assistant', content: streamingContent, streaming: true }}
                  isLast
                />
              </motion.div>
            )}

            {(sending || (streaming && !streamingContent)) && (
              <motion.div
                className={styles.typingWrap}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <div className={styles.ariaAvatarSmall}>
                  <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
                    <circle cx="12" cy="12" r="10" stroke="url(#tg)" strokeWidth="1.5" />
                    <circle cx="12" cy="12" r="3" fill="url(#tg)" />
                    <defs>
                      <linearGradient id="tg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                        <stop stopColor="#8cf0ff" />
                        <stop offset="1" stopColor="#ff92dd" />
                      </linearGradient>
                    </defs>
                  </svg>
                </div>
                <div className={styles.typingDots}>
                  <span />
                  <span />
                  <span />
                </div>
                <span className={styles.typingLabel}>Aria is shaping a response</span>
              </motion.div>
            )}

            {error && (
              <motion.div className={styles.errorMsg} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                Warning: {error}
              </motion.div>
            )}
          </div>

          <ChatInput />
        </section>
      </div>
    </div>
  );
}

function StarterChip({ text }) {
  const { sendMessage } = useChat();

  return (
    <button className={styles.starterChip} onClick={() => sendMessage(text).catch(() => {})}>
      {text}
    </button>
  );
}
