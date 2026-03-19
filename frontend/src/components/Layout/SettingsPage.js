import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { getErrorMessage } from '../../utils/helpers';
import { applyTheme, normalizeTheme } from '../../utils/theme';
import styles from './SettingsPage.module.css';

const PERSONALITIES = [
  { value: 'empathetic', label: 'Empathetic', emoji: 'Heart', desc: 'Warm, validating, and emotionally supportive' },
  { value: 'motivational', label: 'Motivational', emoji: 'Lift', desc: 'Energizing, challenge-focused, and uplifting' },
  { value: 'analytical', label: 'Analytical', emoji: 'Focus', desc: 'Structured, insightful, and problem-solving' },
  { value: 'playful', label: 'Playful', emoji: 'Spark', desc: 'Fun, creative, and light-hearted' },
  { value: 'calm', label: 'Calm', emoji: 'Quiet', desc: 'Serene, grounding, and anxiety-reducing' },
];

const VOICES = [
  { value: 'nova', label: 'Nova', desc: 'Warm and friendly' },
  { value: 'alloy', label: 'Alloy', desc: 'Neutral and balanced' },
  { value: 'echo', label: 'Echo', desc: 'Deep and resonant' },
  { value: 'fable', label: 'Fable', desc: 'Expressive and storyteller-like' },
  { value: 'onyx', label: 'Onyx', desc: 'Rich and authoritative' },
  { value: 'shimmer', label: 'Shimmer', desc: 'Clear and bright' },
];

const PRESET_VOICE_VALUES = new Set(VOICES.map((voice) => voice.value));

export default function SettingsPage() {
  const { user, updatePreferences } = useAuth();
  const [prefs, setPrefs] = useState({ ...user?.preferences });
  const [selectedPresetVoice, setSelectedPresetVoice] = useState(user?.preferences?.voiceId || 'nova');
  const [customVoiceId, setCustomVoiceId] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const nextPrefs = { ...user?.preferences };
    const currentVoiceId = (nextPrefs?.voiceId || 'nova').trim();

    setPrefs(nextPrefs);

    if (PRESET_VOICE_VALUES.has(currentVoiceId)) {
      setSelectedPresetVoice(currentVoiceId);
      setCustomVoiceId('');
    } else {
      setSelectedPresetVoice('nova');
      setCustomVoiceId(currentVoiceId);
    }
  }, [user]);

  useEffect(() => {
    if (prefs?.theme) {
      applyTheme(normalizeTheme(prefs.theme));
    }
  }, [prefs?.theme]);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSaved(false);

    try {
      const resolvedVoiceId = customVoiceId.trim() || selectedPresetVoice || 'nova';
      await updatePreferences({ ...prefs, voiceId: resolvedVoiceId });
      setSaved(true);
      window.setTimeout(() => setSaved(false), 3000);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.page} data-glow="gold">
      <div className={styles.inner}>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <h1 className={styles.title}>Settings</h1>
          <p className={styles.subtitle}>Customize your Aria experience.</p>
        </motion.div>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>AI personality</h2>
          <p className={styles.sectionDesc}>Choose how Aria communicates with you.</p>
          <div className={styles.personalityGrid}>
            {PERSONALITIES.map((personality) => (
              <button
                key={personality.value}
                className={`${styles.personalityCard} ${prefs.aiPersonality === personality.value ? styles.personalityActive : ''}`}
                onClick={() => setPrefs({ ...prefs, aiPersonality: personality.value })}
              >
                <span className={styles.personalityEmoji}>{personality.emoji}</span>
                <span className={styles.personalityLabel}>{personality.label}</span>
                <span className={styles.personalityDesc}>{personality.desc}</span>
              </button>
            ))}
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Voice</h2>
          <p className={styles.sectionDesc}>
            Select a preset voice or enter a custom voice ID for a provider that supports it.
          </p>
          <div className={styles.voiceGrid}>
            {VOICES.map((voice) => (
              <button
                key={voice.value}
                type="button"
                className={`${styles.voiceCard} ${!customVoiceId.trim() && selectedPresetVoice === voice.value ? styles.voiceActive : ''}`}
                onClick={() => {
                  setSelectedPresetVoice(voice.value);
                  setCustomVoiceId('');
                }}
              >
                <span className={styles.voiceLabel}>{voice.label}</span>
                <span className={styles.voiceDesc}>{voice.desc}</span>
              </button>
            ))}
          </div>

          <div className={`${styles.customVoiceBox} ${customVoiceId.trim() ? styles.customVoiceActive : ''}`}>
            <div className={styles.customVoiceHeader}>
              <span className={styles.voiceLabel}>Custom voice ID</span>
              <span className={styles.customVoiceBadge}>{customVoiceId.trim() ? 'Custom active' : 'Optional'}</span>
            </div>
            <input
              type="text"
              className={styles.customVoiceInput}
              placeholder="Enter a custom provider voice ID"
              value={customVoiceId}
              onChange={(event) => setCustomVoiceId(event.target.value)}
            />
            <p className={styles.customVoiceHint}>
              Preset voices work across the built-in voice path. Custom IDs are for providers that support them directly.
            </p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Preferences</h2>
          <div className={styles.toggleList}>
            <ToggleRow
              label="Auto-speak responses"
              desc="Aria automatically speaks her replies using the selected voice."
              checked={prefs.autoSpeak !== false}
              onChange={(value) => setPrefs({ ...prefs, autoSpeak: value })}
            />
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Theme</h2>
          <div className={styles.themeRow}>
            {['dark', 'light', 'cinematic', 'auto'].map((theme) => (
              <button
                key={theme}
                type="button"
                className={`${styles.themeBtn} ${prefs.theme === theme ? styles.themeBtnActive : ''}`}
                onClick={() => setPrefs({ ...prefs, theme })}
              >
                {theme === 'dark'
                  ? 'Dark'
                  : theme === 'light'
                    ? 'Light'
                    : theme === 'cinematic'
                      ? 'Cinematic'
                      : 'System'}
              </button>
            ))}
          </div>
        </section>

        {error && <div className={styles.errorBox}>{error}</div>}

        <div className={styles.saveRow}>
          {saved && <span className={styles.savedMsg}>Settings saved.</span>}
          <button className={styles.saveBtn} onClick={handleSave} disabled={saving}>
            {saving ? <span className={styles.btnSpinner} /> : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ToggleRow({ label, desc, checked, onChange }) {
  return (
    <div className={styles.toggleRow}>
      <div>
        <div className={styles.toggleLabel}>{label}</div>
        <div className={styles.toggleDesc}>{desc}</div>
      </div>
      <button
        className={`${styles.toggle} ${checked ? styles.toggleOn : ''}`}
        onClick={() => onChange(!checked)}
        role="switch"
        aria-checked={checked}
      >
        <span className={styles.toggleThumb} />
      </button>
    </div>
  );
}
