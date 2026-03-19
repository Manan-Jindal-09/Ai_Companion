import React, { useEffect, useMemo, useRef, useState } from 'react';
import styles from './ThemeExperience.module.css';

const ZONES = {
  purple: '157, 99, 255',
  blue: '76, 152, 255',
  cyan: '88, 244, 255',
  gold: '245, 191, 87',
};

const getThemePreference = () =>
  document.documentElement.dataset.themePreference || localStorage.getItem('aria_theme') || 'dark';

export default function ThemeExperience() {
  const sceneRef = useRef(null);
  const [enabled, setEnabled] = useState(false);
  const [cursorVisible, setCursorVisible] = useState(false);
  const [zone, setZone] = useState('purple');
  const [ripples, setRipples] = useState([]);

  const particles = useMemo(() => (
    Array.from({ length: 14 }, (_, index) => ({
      id: index,
      left: `${8 + ((index * 13) % 82)}%`,
      size: `${12 + (index % 5) * 10}px`,
      duration: `${12 + (index % 6) * 2.2}s`,
      delay: `${(index % 7) * 0.6}s`,
    }))
  ), []);

  useEffect(() => {
    const syncTheme = () => {
      setEnabled(getThemePreference() === 'cinematic');
    };

    syncTheme();
    window.addEventListener('aria-theme-change', syncTheme);
    return () => window.removeEventListener('aria-theme-change', syncTheme);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setCursorVisible(false);
      if (sceneRef.current) {
        sceneRef.current.style.setProperty('--cursor-opacity', '0');
      }
      return undefined;
    }

    const handlePointerMove = (event) => {
      setCursorVisible(true);

      const glowTarget = event.target?.closest?.('[data-glow]');
      const nextZone = glowTarget?.dataset?.glow || 'purple';
      setZone(nextZone);

      if (sceneRef.current) {
        sceneRef.current.style.setProperty('--cursor-x', `${event.clientX}px`);
        sceneRef.current.style.setProperty('--cursor-y', `${event.clientY}px`);
        sceneRef.current.style.setProperty('--cursor-color', ZONES[nextZone] || ZONES.purple);
        sceneRef.current.style.setProperty('--cursor-opacity', '1');
      }
    };

    const handlePointerLeave = () => {
      setCursorVisible(false);
      if (sceneRef.current) {
        sceneRef.current.style.setProperty('--cursor-opacity', '0');
      }
    };

    const handleClick = (event) => {
      const glowTarget = event.target?.closest?.('[data-glow]');
      const nextZone = glowTarget?.dataset?.glow || zone;
      const ripple = {
        id: `${Date.now()}-${Math.random()}`,
        x: event.clientX,
        y: event.clientY,
        color: ZONES[nextZone] || ZONES.purple,
      };

      setRipples((current) => [...current, ripple]);
      window.setTimeout(() => {
        setRipples((current) => current.filter((item) => item.id !== ripple.id));
      }, 900);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerdown', handleClick);
    window.addEventListener('pointerleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handleClick);
      window.removeEventListener('pointerleave', handlePointerLeave);
    };
  }, [enabled, zone]);

  useEffect(() => {
    if (sceneRef.current) {
      sceneRef.current.style.setProperty('--cursor-color', ZONES[zone] || ZONES.purple);
    }
  }, [zone]);

  if (!enabled) {
    return null;
  }

  return (
    <div ref={sceneRef} className={`${styles.scene} ${styles[zone]}`} aria-hidden="true">
      <div className={styles.waveField}>
        <div className={styles.waveOne} />
        <div className={styles.waveTwo} />
        <div className={styles.fogLayer} />
      </div>

      <div className={styles.particles}>
        {particles.map((particle) => (
          <span
            key={particle.id}
            className={styles.particle}
            style={{
              left: particle.left,
              width: particle.size,
              height: particle.size,
              animationDuration: particle.duration,
              animationDelay: particle.delay,
            }}
          />
        ))}
      </div>

      <div
        className={styles.cursorAura}
        style={{
          opacity: cursorVisible ? 1 : 0,
        }}
      />

      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          className={styles.ripple}
          style={{
            left: ripple.x,
            top: ripple.y,
            '--ripple-color': ripple.color,
          }}
        />
      ))}
    </div>
  );
}
