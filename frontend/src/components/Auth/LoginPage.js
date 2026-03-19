import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage } from '../../utils/helpers';
import ThemeToggle from '../Shared/ThemeToggle';
import styles from './Auth.module.css';

const loginHighlights = [
  'Emotion-aware guidance that feels warm, not robotic',
  'Private memory and mood context that improve over time',
  'Voice, reflection, and polished motion in one calm space',
];

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await login(email, password);
      window.scrollTo(0, 0);
      navigate('/chat', { replace: true });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.page} data-glow="purple">
      <div className={styles.backdropMesh} />
      <div className={styles.themeToggleWrap}>
        <ThemeToggle />
      </div>

      <div className={styles.shell}>
        <motion.section
          className={styles.storyPanel}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <span className={styles.eyebrow}>A more human AI product</span>
          <h1 className={styles.storyTitle}>Return to a conversation space designed to feel cinematic, calm, and deeply personal.</h1>
          <p className={styles.storyText}>
            Aria remembers context, surfaces emotional signals, and wraps your daily reflection in motion-rich glassmorphism that feels premium on every screen.
          </p>
          <div className={styles.storyHighlights}>
            {loginHighlights.map((item) => (
              <div key={item} className={styles.highlight}>
                <span className={styles.highlightDot} />
                <span>{item}</span>
              </div>
            ))}
          </div>
        </motion.section>

        <motion.div
          className={styles.card}
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={styles.logo}>
            <div className={styles.logoIcon}>A</div>
            <div>
              <span className={styles.logoText}>Aria</span>
              <p className={styles.logoCaption}>Emotionally intelligent companion</p>
            </div>
          </div>

          <h2 className={styles.title}>Welcome back</h2>
          <p className={styles.subtitle}>Step back into your private reflection interface.</p>

          {error && (
            <motion.div className={styles.errorBox} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className={styles.form}>
            <div className={styles.field}>
              <label className={styles.label}>Email</label>
              <input
                type="email"
                className={styles.input}
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                disabled={loading}
              />
            </div>

            <div className={styles.field}>
              <label className={styles.label}>Password</label>
              <input
                type="password"
                className={styles.input}
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                disabled={loading}
              />
            </div>

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? <span className={styles.btnSpinner} /> : 'Enter Aria'}
            </button>
          </form>

          <p className={styles.switchText}>
            Don&apos;t have an account? <Link to="/register" className={styles.switchLink}>Create one</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
