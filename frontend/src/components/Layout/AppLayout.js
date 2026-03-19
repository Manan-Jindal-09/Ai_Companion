import React, { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import styles from './AppLayout.module.css';

export default function AppLayout() {
  const [isCompact, setIsCompact] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth < 1040 : false
  ));
  const [sidebarOpen, setSidebarOpen] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth >= 1040 : true
  ));

  useEffect(() => {
    const handleResize = () => {
      const compact = window.innerWidth < 1040;
      setIsCompact(compact);
      if (!compact) {
        setSidebarOpen(true);
      }
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const closeSidebar = () => setSidebarOpen(false);
  const toggleSidebar = () => setSidebarOpen((open) => !open);

  return (
    <div className={styles.layout}>
      <div className={styles.ambientGlowOne} />
      <div className={styles.ambientGlowTwo} />

      <Sidebar
        open={sidebarOpen}
        onToggle={toggleSidebar}
        onNavigate={isCompact ? closeSidebar : undefined}
      />

      {isCompact && sidebarOpen && (
        <button
          className={styles.sidebarScrim}
          aria-label="Close sidebar"
          onClick={closeSidebar}
        />
      )}

      <div className={styles.stage}>
        {!sidebarOpen && (
          <button className={styles.sidebarPeek} onClick={toggleSidebar}>
            <span className={styles.sidebarPeekIcon}>
              <span />
              <span />
              <span />
            </span>
            Open navigation
          </button>
        )}

        <main className={`${styles.main} ${!sidebarOpen ? styles.mainExpanded : ''}`}>
          <div className={styles.mainInner}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
