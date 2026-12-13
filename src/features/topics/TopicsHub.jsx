import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Compass,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  fetchTopicsCatalog,
  findRelatedTopicId,
  getCachedTopicsCatalogSnapshot,
} from './topicsCatalogService';
import { getSavedTopicIds, toggleSavedTopic } from './topicsStorage';
import TopicCoverImage from './TopicCoverImage';
import TopicDetailView from './TopicDetailView';

export { TopicCoverImage, findRelatedTopicId };

const TopicsHub = ({
  isOpen,
  initialTopicId = null,
  onClose,
  onReadVerseInBible,
  onOpenPlan,
}) => {
  const [catalog, setCatalog] = useState(() => getCachedTopicsCatalogSnapshot());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId);
  const [query, setQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [savedTopicIds, setSavedTopicIds] = useState(() => getSavedTopicIds());

  const catalogScrollRef = useRef(null);
  const savedCatalogScrollTop = useRef(0);

  useEffect(() => {
    if (!isOpen) return undefined;
    setSelectedTopicId(initialTopicId || null);
    setSavedTopicIds(getSavedTopicIds());
    let alive = true;
    fetchTopicsCatalog({ forceRefresh: false }).then((snap) => {
      if (alive && snap) setCatalog(snap);
    });
    return () => {
      alive = false;
    };
  }, [isOpen, initialTopicId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onBack = (e) => {
      e.preventDefault();
      if (selectedTopicId) setSelectedTopicId(null);
      else onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, selectedTopicId, onClose]);

  const selectedTopic = useMemo(
    () => (catalog.topics || []).find((t) => t.id === selectedTopicId) || null,
    [catalog.topics, selectedTopicId]
  );

  // Restore catalog scroll position cleanly when returning from Detail
  useEffect(() => {
    if (!isOpen || selectedTopic) return undefined;
    const raf = requestAnimationFrame(() => {
      if (catalogScrollRef.current) {
        catalogScrollRef.current.scrollTo({
          top: savedCatalogScrollTop.current || 0,
          behavior: 'instant',
        });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, selectedTopic]);

  // Reset Saved filter if all saved topics were removed
  useEffect(() => {
    if (selectedCategory === 'Saved' && savedTopicIds.length === 0) {
      setSelectedCategory('All');
    }
  }, [selectedCategory, savedTopicIds.length]);

  const categories = useMemo(
    () => [
      'All',
      ...(savedTopicIds.length > 0 ? ['Saved'] : []),
      ...(Array.isArray(catalog.categories) ? catalog.categories : []),
    ],
    [catalog.categories, savedTopicIds.length]
  );

  const filteredTopics = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (catalog.topics || []).filter((t) => {
      if (selectedCategory === 'Saved') {
        if (!savedTopicIds.includes(t.id)) return false;
      } else if (selectedCategory !== 'All' && t.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const inKeywords = (t.keywords || []).some((k) => String(k).toLowerCase().includes(q));
      return (
        String(t.title || '').toLowerCase().includes(q) ||
        String(t.shortTitle || '').toLowerCase().includes(q) ||
        String(t.subtitle || '').toLowerCase().includes(q) ||
        inKeywords
      );
    });
  }, [catalog.topics, selectedCategory, savedTopicIds, query]);

  const handleOpenTopic = (topicId) => {
    if (catalogScrollRef.current) {
      savedCatalogScrollTop.current = catalogScrollRef.current.scrollTop;
    }
    setSelectedTopicId(topicId);
  };

  const handleToggleSaveTopic = (topicId) => {
    const res = toggleSavedTopic(topicId);
    setSavedTopicIds(res.savedTopicIds);
  };

  const handleRefreshCatalog = async () => {
    setIsRefreshing(true);
    try {
      const snap = await fetchTopicsCatalog({ forceRefresh: true });
      if (snap) setCatalog(snap);
    } finally {
      setIsRefreshing(false);
    }
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      {selectedTopic ? (
        <TopicDetailView
          topicMeta={selectedTopic}
          catalog={catalog}
          isSaved={savedTopicIds.includes(selectedTopic.id)}
          onToggleSaveTopic={handleToggleSaveTopic}
          onBack={() => setSelectedTopicId(null)}
          onSelectTopic={(nextId) => setSelectedTopicId(nextId)}
          onOpenPlan={
            onOpenPlan
              ? (planId) => {
                  onClose?.();
                  onOpenPlan(planId);
                }
              : undefined
          }
          onReadVerseInBible={(jumpRef) => {
            onClose?.();
            onReadVerseInBible?.(jumpRef);
          }}
        />
      ) : (
        /* ======================== SEE ALL CATALOG VIEW ======================== */
        <>
          <div
            className="fc-hero px-4 pb-9 text-white shrink-0 space-y-3"
            style={{ paddingTop: 'calc(0.95rem + env(safe-area-inset-top, 0px))' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => onClose?.()}
                  aria-label="Back to Discover"
                  className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0 active:scale-95 transition"
                >
                  <ArrowLeft size={17} />
                </button>
                <div className="min-w-0">
                  <h1 className="text-lg font-extrabold text-white truncate">
                    Bible Topics &amp; Promises
                  </h1>
                  <p className="text-xs text-white/75 truncate">
                    God&apos;s Word for every season of your life.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRefreshCatalog}
                disabled={isRefreshing}
                aria-label="Sync Bible Topics"
                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0 active:scale-95 transition disabled:opacity-50"
              >
                <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
              </button>
            </div>

            <div className="bg-white/15 border border-white/20 rounded-2xl px-3.5 py-2.5 flex items-center gap-2">
              <Search size={15} className="text-white/75 shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topics, emotions, keywords..."
                className="flex-1 bg-transparent text-xs text-white placeholder:text-white/65 focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label="Clear search"
                  className="w-5 h-5 rounded-full bg-white/20 flex items-center justify-center text-white"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          <div
            ref={catalogScrollRef}
            className="fc-canvas rounded-t-[26px] -mt-6 px-4 pt-4 pb-[max(1.75rem,env(safe-area-inset-bottom))] flex-1 overflow-y-auto space-y-3.5 relative z-10"
          >
            {/* Scrollable Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                const isSavedChip = cat === 'Saved';
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border inline-flex items-center gap-1 transition active:scale-95 ${
                      active
                        ? 'fc-accent-bg border-transparent shadow-sm'
                        : 'fc-card text-text-muted border-[var(--surface-border)]'
                    }`}
                  >
                    {isSavedChip && <Bookmark size={11} className={active ? 'fill-current' : ''} />}
                    <span>{cat}</span>
                  </button>
                );
              })}
            </div>

            {/* Section Header with Filtered Count */}
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-sm font-extrabold text-text-main">
                {selectedCategory === 'Saved' ? 'Saved topics' : 'Explore topics'}
              </h2>
              <span className="text-xs font-bold text-text-muted">
                {filteredTopics.length} {filteredTopics.length === 1 ? 'topic' : 'topics'}
              </span>
            </div>

            {/* 2-Column Editorial Illustrated Grid */}
            {filteredTopics.length === 0 ? (
              <div className="fc-card rounded-3xl p-7 text-center border border-[var(--surface-border)] space-y-2.5">
                <Compass size={26} className="mx-auto text-accent-violet/70" />
                <p className="text-sm font-extrabold text-text-main">No matching topics</p>
                <p className="text-xs text-text-muted">
                  Try another keyword or reset your category filter.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setSelectedCategory('All');
                  }}
                  className="px-4 py-2 rounded-full fc-accent-bg text-xs font-bold active:scale-95 transition"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3">
                {filteredTopics.map((topic) => {
                  const count = topic.passageCount || topic.verses.length;
                  const isTopicSaved = savedTopicIds.includes(topic.id);
                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => handleOpenTopic(topic.id)}
                      aria-label={`${topic.title} — ${topic.subtitle}`}
                      className="fc-card rounded-2xl overflow-hidden border border-[var(--surface-border)] flex flex-col text-left active:scale-[0.98] transition"
                    >
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-black/10">
                        <TopicCoverImage
                          coverUrl={topic.coverUrl}
                          localCoverFallback={topic.localCoverFallback}
                          accent={topic.accent}
                          className="w-full h-full object-cover"
                        />
                        {isTopicSaved && (
                          <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center">
                            <Bookmark size={12} className="fill-current" />
                          </span>
                        )}
                      </div>
                      <div className="p-3 flex-1 w-full flex flex-col justify-between gap-2.5">
                        <div>
                          <h3 className="text-[13px] font-extrabold text-text-main leading-snug line-clamp-2">
                            {topic.title}
                          </h3>
                          {topic.subtitle && (
                            <p className="text-[11px] text-text-muted leading-snug line-clamp-2 mt-1">
                              {topic.subtitle}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] font-bold text-accent-violet">
                          <span>
                            {count} {count === 1 ? 'passage' : 'passages'}
                          </span>
                          <ArrowRight size={12} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>,
    document.body
  );
};

export default TopicsHub;
