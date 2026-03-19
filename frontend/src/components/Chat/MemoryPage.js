import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { memoryAPI } from '../../services/api';
import {
  MEMORY_TYPE_CONFIG,
  capitalize,
  formatRelativeTime,
  getErrorMessage,
} from '../../utils/helpers';
import styles from './MemoryPage.module.css';

const TYPES = ['all', 'fact', 'preference', 'event', 'emotion', 'goal', 'relationship'];

export default function MemoryPage() {
  const [memories, setMemories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [error, setError] = useState('');

  const isFilteredView = filter !== 'all' || !!search.trim();

  const load = useCallback(async (type = null) => {
    setLoading(true);
    setError('');

    try {
      const { data } = await memoryAPI.getMemories(type ? { type } : {});
      setMemories(data.memories);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setMemories([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(filter === 'all' ? null : filter);
  }, [filter, load]);

  const handleSearch = async (event) => {
    event.preventDefault();

    if (!search.trim()) {
      load(filter === 'all' ? null : filter);
      return;
    }

    setSearching(true);
    setError('');

    try {
      const { data } = await memoryAPI.searchMemories({ query: search });
      setMemories(data.results);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setMemories([]);
    } finally {
      setSearching(false);
    }
  };

  const handleDelete = async (id) => {
    setDeleting(id);
    try {
      await memoryAPI.deleteMemory(id);
      setMemories((previous) => previous.filter((memory) => memory._id !== id));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setDeleting(null);
    }
  };

  const resetView = () => {
    setFilter('all');
    setSearch('');
  };

  const emptyMessage = isFilteredView
    ? `No ${filter === 'all' ? 'matching' : filter} memories found${search.trim() ? ' for this search' : ''}.`
    : "No memories yet. Start chatting with Aria and she will remember important things about you automatically.";

  return (
    <div className={styles.page} data-glow="purple">
      <div className={styles.inner}>
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <h1 className={styles.title}>Memory Bank</h1>
          <p className={styles.subtitle}>
            Things Aria has learned about you over time. These shape every conversation.
          </p>
        </motion.div>

        <form onSubmit={handleSearch} className={styles.searchBar}>
          <input
            type="text"
            className={styles.searchInput}
            placeholder="Search memories semantically..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <button type="submit" className={styles.searchBtn} disabled={searching}>
            {searching ? (
              <span className={styles.spinner} />
            ) : (
              <svg viewBox="0 0 20 20" fill="none" width="15" height="15">
                <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.5" />
                <path d="M12 12l4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </form>

        <div className={styles.filters}>
          {TYPES.map((type) => (
            <button
              key={type}
              className={`${styles.filterBtn} ${filter === type ? styles.filterActive : ''}`}
              onClick={() => {
                setFilter(type);
                setSearch('');
              }}
            >
              {type === 'all' ? 'All' : `${MEMORY_TYPE_CONFIG[type]?.icon} ${capitalize(type)}`}
            </button>
          ))}
        </div>

        <div className={styles.count}>
          {loading ? 'Loading...' : `${memories.length} memor${memories.length === 1 ? 'y' : 'ies'}`}
        </div>

        {error && (
          <div className={styles.empty}>
            <p>{error}</p>
          </div>
        )}

        {loading ? (
          <div className={styles.grid}>
            {[1, 2, 3, 4, 5, 6].map((item) => (
              <div key={item} className="skeleton" style={{ height: 120, borderRadius: 16 }} />
            ))}
          </div>
        ) : !error && memories.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>Memory</span>
            <p>{emptyMessage}</p>
            {isFilteredView && (
              <button className={styles.resetBtn} onClick={resetView}>
                Show all memories
              </button>
            )}
          </div>
        ) : !error && (
          <div className={styles.grid}>
            <AnimatePresence>
              {memories.map((memory) => {
                const config = MEMORY_TYPE_CONFIG[memory.type] || MEMORY_TYPE_CONFIG.fact;

                return (
                  <motion.div
                    key={memory._id}
                    className={styles.card}
                    style={{ '--mc': config.color }}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    layout
                  >
                    <div className={styles.cardHeader}>
                      <span className={styles.cardType} style={{ color: config.color }}>
                        {config.icon} {capitalize(memory.type)}
                      </span>
                      <div className={styles.cardActions}>
                        <span className={styles.importance}>
                          {'*'.repeat(Math.round(memory.importance / 2))}
                        </span>
                        <button
                          className={styles.deleteMemBtn}
                          onClick={() => handleDelete(memory._id)}
                          disabled={deleting === memory._id}
                          title="Delete memory"
                        >
                          {deleting === memory._id ? '...' : 'x'}
                        </button>
                      </div>
                    </div>
                    <p className={styles.cardContent}>{memory.content}</p>
                    <div className={styles.cardMeta}>
                      <span>{formatRelativeTime(memory.createdAt)}</span>
                      {memory.recallCount > 0 && <span>recalled {memory.recallCount}x</span>}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </div>
    </div>
  );
}
