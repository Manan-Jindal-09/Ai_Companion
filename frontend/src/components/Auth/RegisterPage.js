import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage } from '../../utils/helpers';
import ThemeToggle from '../Shared/ThemeToggle';
import styles from './Auth.module.css';

const trustSignals = [
  'Glassmorphic UI with smooth dark and light transitions',
  'Emotion tracking, memory, and premium conversational flow',
  'Voice-first experience ready for calm, daily reflection',
];

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { name, email, password } = form;
    if (!name || !email || !password) {
      setError('All fields are required.');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      await register(name, email, password);
      window.scrollTo(0, 0);
      navigate('/chat', { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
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
          <span className={styles.eyebrow}>Premium emotional AI</span>
          <h1 className={styles.storyTitle}>Create a calm, futuristic companion space that feels designed for real human reflection.</h1>
          <p className={styles.storyText}>
            Your account unlocks conversations that remember context, visualize mood, and wrap every interaction in a polished next-gen interface.
          </p>
          <div className={styles.storyHighlights}>
            {trustSignals.map((item) => (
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
              <p className={styles.logoCaption}>Your emotionally intelligent AI space</p>
            </div>
          </div>

          <h2 className={styles.title}>Create your account</h2>
          <p className={styles.subtitle}>Begin with a premium interface built for trust and clarity.</p>

          {error && (
            <motion.div className={styles.errorBox} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
              {error}
            </motion.div>
          )}

          <form onSubmit={handleSubmit} className={styles.form}>
            {[
              { name: 'name', type: 'text', label: 'Your name', placeholder: 'Alex' },
              { name: 'email', type: 'email', label: 'Email', placeholder: 'you@example.com' },
              { name: 'password', type: 'password', label: 'Password', placeholder: 'Minimum 8 characters' },
            ].map((field) => (
              <div key={field.name} className={styles.field}>
                <label className={styles.label}>{field.label}</label>
                <input
                  type={field.type}
                  name={field.name}
                  className={styles.input}
                  placeholder={field.placeholder}
                  value={form[field.name]}
                  onChange={handleChange}
                  disabled={loading}
                  autoComplete={field.name === 'name' ? 'name' : field.name === 'email' ? 'email' : 'new-password'}
                />
              </div>
            ))}

            <button type="submit" className={styles.submitBtn} disabled={loading}>
              {loading ? <span className={styles.btnSpinner} /> : 'Create my space'}
            </button>
          </form>

          <p className={styles.switchText}>
            Already have an account? <Link to="/login" className={styles.switchLink}>Sign in</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
