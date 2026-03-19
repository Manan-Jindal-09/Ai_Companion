import React, { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import { formatRelativeTime, truncate } from '../../utils/helpers';
import ThemeToggle from '../Shared/ThemeToggle';
import styles from './Sidebar.module.css';

const NAV_ITEMS = [
  { path: '/chat', icon: ChatIcon, label: 'Chat', hint: 'Talk to Aria' },
  { path: '/dashboard', icon: DashboardIcon, label: 'Insights', hint: 'Read your signals' },
  { path: '/memories', icon: MemoryIcon, label: 'Memories', hint: 'Stored context' },
  { path: '/settings', icon: SettingsIcon, label: 'Settings', hint: 'Shape the experience' },
];

export default function Sidebar({ open, onToggle, onNavigate }) {
  const { user, logout } = useAuth();
  const {
    conversations,
    loadConversations,
    newConversation,
    activeConversation,
    openConversation,
    archiveConversation,
  } = useChat();
  const [deleting, setDeleting] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadConversations().catch(() => {});
  }, [loadConversations]);

  const handleNew = () => {
    newConversation();
    navigate('/chat');
    onNavigate?.();
  };

  const handleOpen = (id) => {
    openConversation(id).catch(() => {});
    navigate(`/chat/${id}`);
    onNavigate?.();
  };

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    setDeleting(id);
    try {
      await archiveConversation(id);
      if (activeConversation?._id === id) {
        navigate('/chat');
      }
    } finally {
      setDeleting(null);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
    } finally {
      navigate('/login');
      onNavigate?.();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          className={styles.sidebar}
          initial={{ x: -280, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: -280, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className={styles.chrome} />

          <div className={styles.header}>
            <div className={styles.brand}>
              <div className={styles.brandIcon}>
                <svg viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="url(#sg)" strokeWidth="1.2" />
                  <path d="M8 12c0-2.2 1.8-4 4-4s4 1.8 4 4-1.8 4-4 4" stroke="url(#sg)" strokeWidth="1.2" strokeLinecap="round" />
                  <circle cx="12" cy="12" r="2.5" fill="url(#sg)" />
                  <defs>
                    <linearGradient id="sg" x1="0" y1="0" x2="24" y2="24" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#8cf0ff" />
                      <stop offset="1" stopColor="#ff92dd" />
                    </linearGradient>
                  </defs>
                </svg>
              </div>
              <div>
                <span className={styles.brandName}>Aria</span>
                <span className={styles.brandSub}>Emotional interface</span>
              </div>
            </div>
            <button className={styles.collapseBtn} onClick={onToggle} title="Collapse sidebar">
              <svg viewBox="0 0 20 20" fill="none" width="18" height="18">
                <path d="M13 5l-5 5 5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>

          <div className={styles.presenceCard}>
            <span className={styles.presenceEyebrow}>Current space</span>
            <strong className={styles.presenceTitle}>Calm, responsive, voice-first conversation</strong>
            <p className={styles.presenceText}>
              Move between chat, insights, and memory without leaving the same polished environment.
            </p>
          </div>

          <button className={styles.newChatBtn} onClick={handleNew}>
            <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
              <path d="M10 4v12M4 10h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            New conversation
          </button>

          <nav className={styles.nav}>
            {NAV_ITEMS.map(({ path, icon: Icon, label, hint }) => (
              <NavLink
                key={path}
                to={path}
                end={path === '/chat'}
                onClick={() => onNavigate?.()}
                className={({ isActive }) => `${styles.navItem} ${isActive ? styles.navActive : ''}`}
              >
                <Icon />
                <div>
                  <span>{label}</span>
                  <small className={styles.navHint}>{hint}</small>
                </div>
              </NavLink>
            ))}
          </nav>

          <div className={styles.section}>
            <div className={styles.sectionLabel}>Recent conversations</div>
            <div className={styles.convList}>
              {conversations.length === 0 && (
                <div className={styles.empty}>No conversations yet</div>
              )}

              {conversations.map((conversation) => (
                <div
                  key={conversation._id}
                  className={`${styles.convItem} ${activeConversation?._id === conversation._id ? styles.convActive : ''}`}
                  onClick={() => handleOpen(conversation._id)}
                >
                  <div className={styles.convTitle}>{truncate(conversation.title, 32)}</div>
                  <div className={styles.convMeta}>{formatRelativeTime(conversation.lastMessageAt)}</div>
                  <button
                    className={styles.deleteBtn}
                    onClick={(e) => handleDelete(e, conversation._id)}
                    disabled={deleting === conversation._id}
                    title="Archive"
                  >
                    {deleting === conversation._id ? '...' : 'x'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.footer}>
            <div className={styles.userInfo}>
              <div className={styles.avatar}>{user?.name?.charAt(0)?.toUpperCase()}</div>
              <div className={styles.userMeta}>
                <div className={styles.userName}>{user?.name}</div>
                <div className={styles.userEmail}>{truncate(user?.email, 22)}</div>
              </div>
            </div>
            <ThemeToggle />
            <button className={styles.logoutBtn} onClick={handleLogout} title="Sign out">
              <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
                <path d="M13 7l3 3-3 3M16 10H8M8 3H5a1 1 0 00-1 1v12a1 1 0 001 1h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              <span>Sign out</span>
            </button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

function ChatIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <path d="M2 5a2 2 0 012-2h12a2 2 0 012 2v8a2 2 0 01-2 2H6l-4 2V5z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

function DashboardIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <rect x="2" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="2" y="11" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <rect x="11" y="11" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

function MemoryIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <path d="M10 2a6 6 0 016 6c0 2.4-1.4 4.5-3.5 5.5V16a.5.5 0 01-.5.5h-4a.5.5 0 01-.5-.5v-2.5C5.4 12.5 4 10.4 4 8a6 6 0 016-6z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 17.5h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" width="16" height="16">
      <circle cx="10" cy="10" r="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M4.2 15.8l1.4-1.4M14.4 5.6l1.4-1.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
