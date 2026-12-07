import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Search,
  Bookmark,
  MapPin,
  Eye,
  Clock,
  Share2,
  Newspaper
} from 'lucide-react';
import type { NewsSortOption, PublicNewsPost } from '../../types/newsFeed';
import { NEWS_POST_CATEGORIES } from '../../types/newsFeed';
import {
  getBookmarkedNewsIds,
  newsFeedService,
  toggleBookmarkedNewsId
} from '../../services/newsFeedService';
import { NewsArticleModal, formatNewsTimeAgo, formatViewsCompact } from '../feed/NewsArticleModal';

interface NewsSavedSearchModalProps {
  initialMode: 'saved' | 'search';
  onClose: () => void;
  onBookmarksChanged?: (ids: string[]) => void;
}

export const NewsSavedSearchModal: React.FC<NewsSavedSearchModalProps> = ({
  initialMode,
  onClose,
  onBookmarksChanged
}) => {
  const [tab, setTab] = useState<'saved' | 'search'>(initialMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [district, setDistrict] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [sortOption, setSortOption] = useState<NewsSortOption>('latest');

  const [items, setItems] = useState<PublicNewsPost[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => getBookmarkedNewsIds());
  const [activeArticle, setActiveArticle] = useState<PublicNewsPost | null>(null);

  const loadNews = useCallback(
    async (pageNum = 1, append = false) => {
      setLoading(true);
      try {
        const res = await newsFeedService.listNews({
          category: category === 'All' ? undefined : category,
          district: district.trim() || undefined,
          search: searchQuery.trim() || undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          sort: sortOption,
          page: pageNum,
          limit: tab === 'saved' ? 50 : 15
        });

        let list = res.items || [];
        if (tab === 'saved') {
          const savedSet = new Set(getBookmarkedNewsIds());
          list = list.filter((p) => savedSet.has(p.id));
        }
        setItems((prev) => (append ? [...prev, ...list] : list));
        setPage(pageNum);
        setHasMore(tab === 'saved' ? false : Boolean(res.pagination?.hasMore));
      } catch {
        // Keep current list on transient failure
      } finally {
        setLoading(false);
      }
    },
    [tab, category, district, searchQuery, dateFrom, dateTo, sortOption]
  );

  useEffect(() => {
    loadNews(1, false);
  }, [loadNews]);

  const handleToggleBookmark = (newsId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const next = toggleBookmarkedNewsId(newsId);
    setBookmarkedIds(next);
    onBookmarksChanged?.(next);
    if (tab === 'saved') {
      const savedSet = new Set(next);
      setItems((prev) => prev.filter((item) => savedSet.has(item.id)));
    }
  };

  const handleShare = async (article: PublicNewsPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}/?news=${encodeURIComponent(article.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: article.headline, text: article.headline, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${article.headline}\n${url}`);
      }
    } catch {
      // User dismissed share
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 88,
        background: 'rgba(16, 21, 46, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '12px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '620px',
          maxHeight: '90vh',
          background: '#FFFFFF',
          borderRadius: '18px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 50px rgba(16, 21, 46, 0.28)'
        }}
      >
        {/* Modal Header */}
        <div
          style={{
            background: '#10152E',
            color: '#FFFFFF',
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => setTab('saved')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '999px',
                border: 'none',
                background: tab === 'saved' ? '#F4510B' : 'rgba(255,255,255,0.14)',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Bookmark size={13} />
              Saved ({bookmarkedIds.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('search')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '999px',
                border: 'none',
                background: tab === 'search' ? '#F4510B' : 'rgba(255,255,255,0.14)',
                color: '#FFFFFF',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Search size={13} />
              Search & Filter
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '999px',
              border: 'none',
              background: 'rgba(255,255,255,0.16)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Filter Controls when in Search & Filter tab */}
        {tab === 'search' && (
          <div
            style={{
              padding: '12px 14px',
              background: '#F5F5F7',
              borderBottom: '1px solid #E5E7EB',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div style={{ display: 'flex', gap: '6px' }}>
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#FFFFFF',
                  border: '1px solid #D1D5DB',
                  borderRadius: '9px',
                  padding: '6px 10px'
                }}
              >
                <Search size={14} color="#6B7280" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search headline, location, district, creator..."
                  style={{ width: '100%', border: 'none', outline: 'none', fontSize: '12px' }}
                />
              </div>
              <button
                type="button"
                onClick={() => loadNews(1, false)}
                style={{
                  background: '#F4510B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '9px',
                  padding: '7px 14px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                Search
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '6px' }}>
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as NewsSortOption)}
                style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '11px', fontWeight: 600 }}
              >
                <option value="latest">Sort: Latest</option>
                <option value="trending">Sort: Trending</option>
                <option value="most_viewed">Sort: Most Viewed</option>
              </select>

              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '11px', fontWeight: 600 }}
              >
                <option value="All">Category: All</option>
                {NEWS_POST_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="District filter..."
                style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '11px' }}
              />

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                style={{ padding: '6px 8px', borderRadius: '8px', border: '1px solid #D1D5DB', background: '#FFFFFF', fontSize: '11px' }}
              />
            </div>
          </div>
        )}

        {/* List Body */}
        <div style={{ padding: '14px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {loading && items.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', fontSize: '12px', color: '#6B7280' }}>
              Loading news...
            </div>
          ) : items.length === 0 ? (
            <div style={{ padding: '34px 16px', textAlign: 'center', color: '#6B7280' }}>
              <Newspaper size={30} color="#F4510B" style={{ margin: '0 auto 8px' }} />
              <div style={{ fontSize: '14px', fontWeight: 800, color: '#10152E', marginBottom: '4px' }}>
                {tab === 'saved' ? 'No Saved News Bookmarks Yet' : 'No Matching News Found'}
              </div>
              <div style={{ fontSize: '12px' }}>
                {tab === 'saved'
                  ? 'Bookmark articles from the Feed to read them anytime here.'
                  : 'Try adjusting your search keywords, category, or district.'}
              </div>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                onClick={() => setActiveArticle(item)}
                style={{
                  border: '1px solid #E5E7EB',
                  borderRadius: '12px',
                  padding: '10px',
                  display: 'flex',
                  gap: '10px',
                  cursor: 'pointer',
                  background: '#FFFFFF'
                }}
              >
                <img
                  src={item.thumbnail}
                  alt={item.headline}
                  style={{ width: '96px', height: '74px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '10px', fontWeight: 800, color: '#F4510B', marginBottom: '2px' }}>
                    {item.category}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#10152E', lineHeight: 1.3 }}>
                    {item.headline}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '6px', fontSize: '11px', color: '#6B7280' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        <MapPin size={11} color="#F4510B" /> {item.location}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        <Clock size={11} /> {formatNewsTimeAgo(item.publishedAt)}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '2px' }}>
                        <Eye size={11} /> {formatViewsCompact(item.viewsCount)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={(e) => handleToggleBookmark(item.id, e)}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px' }}
                      >
                        <Bookmark
                          size={14}
                          color={bookmarkedIds.includes(item.id) ? '#F4510B' : '#6B7280'}
                          fill={bookmarkedIds.includes(item.id) ? '#F4510B' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShare(item, e)}
                        style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px' }}
                      >
                        <Share2 size={14} color="#6B7280" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}

          {hasMore && (
            <button
              type="button"
              onClick={() => loadNews(page + 1, true)}
              disabled={loading}
              style={{
                padding: '9px',
                borderRadius: '10px',
                border: '1px solid #F4510B',
                background: '#FFFFFF',
                color: '#F4510B',
                fontSize: '12px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {loading ? 'Loading...' : 'Load More News'}
            </button>
          )}
        </div>
      </div>

      {activeArticle && (
        <NewsArticleModal
          article={activeArticle}
          isBookmarked={bookmarkedIds.includes(activeArticle.id)}
          onToggleBookmark={(id) => handleToggleBookmark(id)}
          onShare={(art) => handleShare(art)}
          onRecordView={(id) => newsFeedService.recordView(id)}
          onViewRecorded={(newsId, viewsCount) => {
            setItems((prev) => prev.map((p) => (p.id === newsId ? { ...p, viewsCount } : p)));
          }}
          onClose={() => setActiveArticle(null)}
        />
      )}
    </div>
  );
};
