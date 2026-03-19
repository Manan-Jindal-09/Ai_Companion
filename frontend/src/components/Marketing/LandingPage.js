import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion, useScroll, useTransform } from 'framer-motion';
import ThemeToggle from '../Shared/ThemeToggle';
import styles from './LandingPage.module.css';

const featureCards = [
  {
    eyebrow: 'Emotion-aware intelligence',
    title: 'Aria responds like a calm, emotionally fluent guide',
    text: 'Every conversation blends companionship, memory, and reflection so the interface feels less like a bot and more like a thoughtful presence.',
  },
  {
    eyebrow: 'Private memory system',
    title: 'The product learns what matters without feeling cold',
    text: 'Preferences, goals, stressors, and uplifting moments become reusable context that shapes future guidance with more warmth and relevance.',
  },
  {
    eyebrow: 'Voice-first rituals',
    title: 'Talk, listen, and reflect with cinematic smoothness',
    text: 'Voice responses, mood insights, and guided flows are designed to feel modern, tactile, and emotionally safe across mobile and desktop.',
  },
];

const testimonials = [
  { quote: 'It feels serene, premium, and deeply human. Like having a beautifully designed emotional OS.', name: 'Aarav', role: 'Student beta user' },
  { quote: 'The memory layer makes the companion feel present. The UI feels closer to a product launch film than a typical dashboard.', name: 'Nina', role: 'Designer' },
  { quote: 'It turns reflection into something you actually want to come back to. Calm, polished, and unexpectedly personal.', name: 'Marcus', role: 'Founder' },
];

const stepItems = [
  { index: '01', title: 'Open a conversation', text: 'Start with text or voice and let the interface adapt softly around what you need.' },
  { index: '02', title: 'Read your emotional signals', text: 'Mood insights, guided prompts, and interaction cues create a feeling of presence without overwhelm.' },
  { index: '03', title: 'Build momentum over time', text: 'Memories, trends, and rituals compound so Aria becomes more useful with every session.' },
];

export default function LandingPage() {
  const { scrollYProgress } = useScroll();
  const heroShift = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const heroGlow = useTransform(scrollYProgress, [0, 0.45], [1, 0.45]);
  const floatingCards = useMemo(() => [
    { title: 'Mood synced', value: 'Calm focus', offset: '12%' },
    { title: 'Memory signal', value: 'Exam prep + cricket', offset: '42%' },
    { title: 'Voice ready', value: 'Listen / reflect', offset: '70%' },
  ], []);

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link to="/" className={styles.brand}>
          <span className={styles.brandMark}>A</span>
          <span className={styles.brandText}>Aria</span>
        </Link>
        <div className={styles.navActions}>
          <ThemeToggle />
          <Link to="/login" className={styles.linkBtn}>Sign in</Link>
          <Link to="/register" className={styles.primaryBtn}>Start free</Link>
        </div>
      </header>

      <motion.section className={styles.hero} style={{ y: heroShift, opacity: heroGlow }} data-glow="purple">
        <div className={styles.heroGlow} />
        <div className={styles.heroGrid} />
        <div className={styles.heroContent}>
          <motion.span
            className={styles.kicker}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55 }}
          >
            Next-generation emotional AI product
          </motion.span>
          <motion.h1
            className={styles.headline}
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.05 }}
          >
            A calm, cinematic interface for conversations that actually feel personal.
          </motion.h1>
          <motion.p
            className={styles.subhead}
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.12 }}
          >
            Aria blends emotionally aware conversation, living memory, voice rituals, and polished motion into a futuristic companion experience with warmth at its core.
          </motion.p>
          <motion.div
            className={styles.heroActions}
            initial={{ opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, delay: 0.18 }}
          >
            <Link to="/register" className={styles.primaryBtn}>Create your space</Link>
            <a href="#story" className={styles.secondaryBtn}>See how it feels</a>
          </motion.div>
        </div>

        <motion.div
          className={styles.heroStage}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, delay: 0.12 }}
        >
          <div className={styles.stagePanel}>
            <div className={styles.stageTopline}>Emotion engine - voice rituals - adaptive memory</div>
            <div className={styles.stageShell}>
              <div className={styles.stageSidebar}>
                <span className={styles.stageDot} />
                <span className={styles.stageLine} />
                <span className={styles.stageLineShort} />
                <span className={styles.stageLine} />
              </div>
              <div className={styles.stageConversation}>
                <motion.div className={`${styles.chatGlass} ${styles.chatGlassAssistant}`} animate={{ y: [0, -4, 0] }} transition={{ duration: 5, repeat: Infinity }}>
                  A deeply polished companion for reflection, focus, and emotional clarity.
                </motion.div>
                <motion.div className={`${styles.chatGlass} ${styles.chatGlassUser}`} animate={{ y: [0, 4, 0] }} transition={{ duration: 5.4, repeat: Infinity }}>
                  Help me feel calmer before tomorrow&apos;s test.
                </motion.div>
                <div className={styles.typingRow}>
                  <span />
                  <span />
                  <span />
                </div>
              </div>
            </div>
          </div>

          {floatingCards.map((card, index) => (
            <motion.div
              key={card.title}
              className={styles.floatingCard}
              style={{ left: card.offset }}
              animate={{ y: index % 2 === 0 ? [0, -12, 0] : [0, 10, 0] }}
              transition={{ duration: 6 + index, repeat: Infinity, ease: 'easeInOut' }}
            >
              <span>{card.title}</span>
              <strong>{card.value}</strong>
            </motion.div>
          ))}
        </motion.div>
      </motion.section>

      <section id="story" className={styles.storySection} data-glow="blue">
        <div className={styles.storyIntro}>
          <span className={styles.sectionEyebrow}>Designed like a product launch, not a utility dashboard</span>
          <h2 className={styles.sectionTitle}>Every surface is meant to feel soft, lucid, and emotionally intelligent.</h2>
        </div>
        <div className={styles.storyGrid}>
          {featureCards.map((card, index) => (
            <motion.article
              key={card.title}
              className={styles.storyCard}
              initial={{ opacity: 0, y: 28 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.55, delay: index * 0.08 }}
            >
              <span className={styles.storyEyebrow}>{card.eyebrow}</span>
              <h3>{card.title}</h3>
              <p>{card.text}</p>
            </motion.article>
          ))}
        </div>
      </section>

      <section className={styles.timelineSection} data-glow="cyan">
        <div className={styles.timelinePanel}>
          <div className={styles.timelineHeader}>
            <span className={styles.sectionEyebrow}>Smooth storytelling</span>
            <h2 className={styles.sectionTitle}>A premium flow from first hello to long-term growth.</h2>
          </div>
          <div className={styles.timelineList}>
            {stepItems.map((step, index) => (
              <motion.div
                key={step.index}
                className={styles.timelineItem}
                initial={{ opacity: 0, x: index % 2 === 0 ? -24 : 24 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{ duration: 0.5, delay: index * 0.08 }}
              >
                <div className={styles.timelineIndex}>{step.index}</div>
                <div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.testimonialSection} data-glow="blue">
        <div className={styles.storyIntro}>
          <span className={styles.sectionEyebrow}>Social proof</span>
          <h2 className={styles.sectionTitle}>It should feel emotional, futuristic, and unmistakably premium.</h2>
        </div>
        <div className={styles.testimonialGrid}>
          {testimonials.map((item, index) => (
            <motion.blockquote
              key={item.name}
              className={styles.testimonialCard}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.35 }}
              transition={{ duration: 0.52, delay: index * 0.08 }}
            >
              <p>"{item.quote}"</p>
              <footer>
                <strong>{item.name}</strong>
                <span>{item.role}</span>
              </footer>
            </motion.blockquote>
          ))}
        </div>
      </section>

      <section className={styles.ctaSection} data-glow="gold">
        <motion.div
          className={styles.ctaPanel}
          initial={{ opacity: 0, scale: 0.97 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.35 }}
          transition={{ duration: 0.55 }}
        >
          <span className={styles.sectionEyebrow}>Start your experience</span>
          <h2 className={styles.sectionTitle}>Bring the premium interaction layer into the app you already built.</h2>
          <p className={styles.ctaText}>
            Sign in to continue your conversations, or create a new account and step into the redesigned Aria interface.
          </p>
          <div className={styles.heroActions}>
            <Link to="/register" className={styles.primaryBtn}>Enter Aria</Link>
            <Link to="/login" className={styles.secondaryBtn}>I already have access</Link>
          </div>
        </motion.div>
      </section>
    </div>
  );
}
