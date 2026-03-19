import React from 'react';
import { motion } from 'framer-motion';
import { getEmotionConfig } from '../../utils/helpers';
import styles from './EmotionIndicator.module.css';

export default function EmotionIndicator({ emotion }) {
  if (!emotion) return null;
  const cfg = getEmotionConfig(emotion.emotion || emotion);
  const confidence = emotion.confidence;

  return (
    <motion.div
      className={styles.badge}
      style={{ '--ec': cfg.color }}
      initial={{ opacity: 0, scale: 0.8, y: -8 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.3, ease: [0.34, 1.56, 0.64, 1] }}
      title={`Detected: ${cfg.label}${confidence ? ` (${(confidence*100).toFixed(0)}% confidence)` : ''}`}
    >
      <span className={styles.emoji}>{cfg.emoji}</span>
      <span className={styles.label}>{cfg.label}</span>
      {confidence && (
        <div className={styles.bar}>
          <div className={styles.barFill} style={{ width: `${confidence * 100}%` }} />
        </div>
      )}
    </motion.div>
  );
}
