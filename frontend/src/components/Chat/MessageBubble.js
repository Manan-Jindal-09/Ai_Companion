import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import { formatMessageTime, getEmotionConfig } from '../../utils/helpers';
import styles from './MessageBubble.module.css';

export default function MessageBubble({ message }) {
  const { user } = useAuth();
  const {
    toggleAudio,
    stopAudio,
    audioPlaying,
    currentAudioUrl,
    speechSpeaking,
    currentSpeechKey,
  } = useChat();
  const [showEmotion, setShowEmotion] = useState(false);

  const isUser = message.role === 'user';
  const isStreaming = message.streaming;
  const canLocalSpeak = typeof window !== 'undefined'
    && !!window.speechSynthesis
    && !!window.SpeechSynthesisUtterance;
  const isMessageSpeaking = (
    (!!message.audioUrl && audioPlaying && currentAudioUrl === message.audioUrl)
    || (speechSpeaking && currentSpeechKey === message._id)
  );
  const canPlayMessage = !isUser && !!message.content && (!!message.audioUrl || canLocalSpeak);

  const emotion = message.emotion?.detected;
  const emotionConfig = emotion ? getEmotionConfig(emotion) : null;
  const emotionStyle = emotionConfig
    ? {
        backgroundColor: `${emotionConfig.color}14`,
        borderColor: `${emotionConfig.color}38`,
        color: emotionConfig.color,
      }
    : undefined;

  const handleAudio = () => {
    if (!canPlayMessage) return;
    if (isMessageSpeaking) {
      stopAudio();
    } else {
      toggleAudio(message.audioUrl, message.content, message._id);
    }
  };

  return (
    <div className={`${styles.row} ${isUser ? styles.rowUser : styles.rowAssistant}`}>
      {!isUser && (
        <div className={styles.avatar}>
          <svg viewBox="0 0 24 24" fill="none" width="14" height="14">
            <circle cx="12" cy="12" r="10" stroke="url(#bg)" strokeWidth="1.5" />
            <circle cx="12" cy="12" r="3" fill="url(#bg)" />
            <defs>
              <linearGradient id="bg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                <stop stopColor="#8cf0ff" />
                <stop offset="1" stopColor="#ff92dd" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      )}

      <div className={styles.content}>
        <div className={`${styles.bubble} ${isUser ? styles.bubbleUser : styles.bubbleAssistant}`}>
          {!isUser && <span className={styles.bubbleTag}>Aria</span>}
          <p className={styles.text}>
            {message.content}
            {isStreaming && <span className={styles.cursor} />}
          </p>
        </div>

        <div className={`${styles.meta} ${isUser ? styles.metaUser : ''}`}>
          {message.createdAt && (
            <span className={styles.time}>{formatMessageTime(message.createdAt)}</span>
          )}

          {isUser && emotionConfig && (
            <button
              className={styles.emotionBadge}
              style={emotionStyle}
              onClick={() => setShowEmotion((current) => !current)}
              title={`Detected emotion: ${emotionConfig.label}`}
            >
              <span>{emotionConfig.emoji}</span>
              {showEmotion && (
                <span className={styles.emotionLabel}>
                  {emotionConfig.label}
                  {message.emotion.confidence
                    ? ` | ${(message.emotion.confidence * 100).toFixed(0)}%`
                    : ''}
                </span>
              )}
            </button>
          )}

          {canPlayMessage && (
            <button
              className={`${styles.audioBtn} ${isMessageSpeaking ? styles.audioBtnActive : ''}`}
              onClick={handleAudio}
              title={message.audioUrl ? 'Play or stop audio' : 'Speak or stop message'}
            >
              {isMessageSpeaking ? <StopIcon /> : <PlayIcon />}
            </button>
          )}

          {isUser && message.inputType === 'voice' && (
            <span className={styles.voiceTag}>voice</span>
          )}
        </div>
      </div>

      {isUser && (
        <div className={styles.avatarUser}>
          {user?.name?.charAt(0)?.toUpperCase()}
        </div>
      )}
    </div>
  );
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="12" height="12">
      <path d="M4 3l9 5-9 5V3z" fill="currentColor" />
    </svg>
  );
}

function StopIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" width="12" height="12">
      <rect x="3" y="3" width="4" height="10" rx="1" fill="currentColor" />
      <rect x="9" y="3" width="4" height="10" rx="1" fill="currentColor" />
    </svg>
  );
}
