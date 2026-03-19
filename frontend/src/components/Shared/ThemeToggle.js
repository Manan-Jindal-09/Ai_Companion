import React, { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { applyTheme, getStoredTheme, normalizeTheme } from '../../utils/theme';
import styles from './ThemeToggle.module.css';

const MODES = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'cinematic', label: 'Cinematic' },
  { value: 'auto', label: 'Auto' },
];

export default function ThemeToggle() {
  const [theme, setTheme] = useState(() => getStoredTheme());
  const activeMode = useMemo(() => normalizeTheme(theme), [theme]);

  const cycleTheme = () => {
    const currentIndex = MODES.findIndex((mode) => mode.value === activeMode);
    const nextMode = MODES[(currentIndex + 1) % MODES.length].value;
    applyTheme(nextMode);
    setTheme(nextMode);
  };

  return (
    <motion.button
      className={styles.toggle}
      onClick={cycleTheme}
      whileTap={{ scale: 0.96 }}
      whileHover={{ y: -1 }}
      title={`Theme: ${MODES.find((mode) => mode.value === activeMode)?.label}`}
    >
      <span className={styles.label}>Theme</span>
      <div className={styles.track}>
        <AnimatePresence mode="wait">
          <motion.span
            key={activeMode}
            className={styles.mode}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.2 }}
          >
            {activeMode === 'dark'
              ? 'Moon'
              : activeMode === 'light'
                ? 'Sun'
                : activeMode === 'cinematic'
                  ? 'Cinema'
                  : 'Auto'}
          </motion.span>
        </AnimatePresence>
      </div>
    </motion.button>
  );
}
