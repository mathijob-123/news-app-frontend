import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Flame,
  MapPin,
  Landmark,
  Globe,
  Briefcase,
  Trophy,
  Zap,
  Search,
  SlidersHorizontal,
  Bookmark,
  Share2,
  Eye,
  Clock,
  BookOpen,
  TrendingUp,
  Newspaper,
  Megaphone,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Plus,
  BadgeCheck,
  RefreshCw,
  X,
  Film
} from 'lucide-react';
import type { Advertisement, LocationCoordinates, VideoPost } from '../../types';
import type { NewsFeedNavTab, NewsSortOption, PublicNewsPost } from '../../types/newsFeed';
import { NEWS_FEED_NAV_TABS, NEWS_POST_CATEGORIES } from '../../types/newsFeed';
import {
  getBookmarkedNewsIds,
  newsFeedService,
  toggleBookmarkedNewsId
} from '../../services/newsFeedService';
import { NewsArticleModal, formatNewsTimeAgo, formatViewsCompact } from './NewsArticleModal';
import { FeedAdCard } from './FeedAdCard';
import { NewsCard } from './NewsCard';

interface NewsFeedPortalProps {
  activeLocation: LocationCoordinates;
  legacyFeedPosts: VideoPost[];
  feedAds: Advertisement[];
  externalSearchOpen?: boolean;
  onCloseExternalSearch?: () => void;
  onOpenSubmitNews: () => void;
  onOpenCreatorPortal: () => void;
  onOpenAdvertise: () => void;
  onOpenPostInSpots: (post: VideoPost) => void;
  onLikeLegacyPost: (postId: string) => void;
  onSaveLegacyPost: (postId: string) => void;
  onOpenCommentsLegacy: (post: VideoPost) => void;
  onShareLegacyPost: (post: VideoPost) => void;
  onReportCopyrightLegacy: (post: VideoPost) => void;
  onAdClick: (ad: Advertisement) => void;
  onAdImpression: (ad: Advertisement) => void;
  refreshSignal?: number;
}

const NAV_TAB_META: Record<
  NewsFeedNavTab,
  { icon: React.ReactNode; label: string }
> = {
  Top: { icon: <Flame size={13} />, label: 'Top' },
  Local: { icon: <MapPin size={13} />, label: 'Local' },
  'Tamil Nadu': { icon: <Landmark size={13} />, label: 'Tamil Nadu' },
  India: { icon: <Globe size={13} />, label: 'India' },
  Business: { icon: <Briefcase size={13} />, label: 'Business' },
  Sports: { icon: <Trophy size={13} />, label: 'Sports' },
  'Breaking News': { icon: <Zap size={13} />, label: 'Breaking News' }
};

function getCategoryBadgeStyle(category: string): { bg: string; color: string } {
  const c = category.toLowerCase();
  if (c.includes('local')) return { bg: '#FFF1E8', color: '#F4510B' };
  if (c.includes('weather')) return { bg: '#E0F2FE', color: '#0369A1' };
  if (c.includes('business')) return { bg: '#EDE9FE', color: '#6D28D9' };
  if (c.includes('sports')) return { bg: '#DCFCE7', color: '#15803D' };
  if (c.includes('crime')) return { bg: '#FEE2E2', color: '#B91C1C' };
  if (c.includes('politics') || c.includes('government')) return { bg: '#FEF3C7', color: '#B45309' };
  if (c.includes('education')) return { bg: '#E0E7FF', color: '#3730A3' };
  return { bg: '#F3F4F6', color: '#374151' };
}

export const NewsFeedPortal: React.FC<NewsFeedPortalProps> = ({
  activeLocation,
  legacyFeedPosts,
  feedAds,
  externalSearchOpen,
  onCloseExternalSearch,
  onOpenSubmitNews,
  onOpenCreatorPortal,
  onOpenAdvertise,
  onOpenPostInSpots,
  onLikeLegacyPost,
  onSaveLegacyPost,
  onOpenCommentsLegacy,
  onShareLegacyPost,
  onReportCopyrightLegacy,
  onAdClick,
  onAdImpression,
  refreshSignal = 0
}) => {
  const activeAreaName =
    activeLocation.neighborhood || activeLocation.taluk || activeLocation.placeName || 'Ponneri';
  const activeDistrictName = activeLocation.district || 'Thiruvallur';

  const [navTab, setNavTab] = useState<NewsFeedNavTab>('Top');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedLocalChip, setSelectedLocalChip] = useState<string>(activeAreaName);

  const [breakingNews, setBreakingNews] = useState<PublicNewsPost[]>([]);
  const [breakingIndex, setBreakingIndex] = useState(0);
  const [trendingNews, setTrendingNews] = useState<PublicNewsPost[]>([]);
  const [latestNews, setLatestNews] = useState<PublicNewsPost[]>([]);
  const [localUpdates, setLocalUpdates] = useState<PublicNewsPost[]>([]);
  const [localLocations, setLocalLocations] = useState<string[]>([
    activeAreaName,
    'Ponneri',
    'Tiruvallur',
    'Minjur',
    'Gummidipoondi',
    'Avadi',
    'Redhills',
    'Poonamallee',
    'Chennai Central Hub',
    'Anna Nagar'
  ].filter((val, idx, arr) => arr.findIndex((v) => v.toLowerCase() === val.toLowerCase()) === idx));

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // See All / Search & Filter mode state
  const [fullListMode, setFullListMode] = useState<'none' | 'trending' | 'latest' | 'saved'>('none');
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDistrict, setFilterDistrict] = useState('');
  const [filterDateFrom, setFilterDateFrom] = useState('');
  const [filterDateTo, setFilterDateTo] = useState('');
  const [sortOption, setSortOption] = useState<NewsSortOption>('latest');

  const [seeAllItems, setSeeAllItems] = useState<PublicNewsPost[]>([]);
  const [seeAllPage, setSeeAllPage] = useState(1);
  const [seeAllHasMore, setSeeAllHasMore] = useState(false);
  const [seeAllLoading, setSeeAllLoading] = useState(false);

  const [activeArticle, setActiveArticle] = useState<PublicNewsPost | null>(null);
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => getBookmarkedNewsIds());

  const navScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedLocalChip(activeAreaName);
  }, [activeAreaName]);

  useEffect(() => {
    if (externalSearchOpen) {
      setShowFilters(true);
      setFullListMode('latest');
      onCloseExternalSearch?.();
    }
  }, [externalSearchOpen, onCloseExternalSearch]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const loadHomeFeed = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await newsFeedService.getHomeFeed({
        location: activeAreaName,
        district: activeDistrictName,
        navTab,
        localLocation: selectedLocalChip,
        category: selectedCategory === 'All' ? undefined : selectedCategory,
        limit: 12
      });
      setBreakingNews(data.breakingNews || []);
      setBreakingIndex(0);
      setTrendingNews(data.trendingNews || []);
      setLatestNews(data.latestNews || []);
      setLocalUpdates(data.localUpdates || []);
      if (data.localLocations && data.localLocations.length > 0) {
        setLocalLocations(data.localLocations);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load Spotlight360 news feed.');
    } finally {
      setLoading(false);
    }
  }, [activeAreaName, activeDistrictName, navTab, selectedLocalChip, selectedCategory, refreshSignal]);

  useEffect(() => {
    loadHomeFeed();
  }, [loadHomeFeed]);

  const loadSeeAllFeed = useCallback(
    async (pageNum = 1, append = false) => {
      setSeeAllLoading(true);
      try {
        const effectiveSort =
          fullListMode === 'trending' && sortOption === 'latest' ? 'trending' : sortOption;
        const res = await newsFeedService.listNews({
          navTab,
          category: selectedCategory === 'All' ? undefined : selectedCategory,
          district: filterDistrict || undefined,
          search: searchQuery || undefined,
          dateFrom: filterDateFrom || undefined,
          dateTo: filterDateTo || undefined,
          sort: effectiveSort,
          page: pageNum,
          limit: 15
        });

        let nextItems = res.items || [];
        if (fullListMode === 'saved') {
          const savedSet = new Set(getBookmarkedNewsIds());
          nextItems = nextItems.filter((item) => savedSet.has(item.id));
        }

        setSeeAllItems((prev) => (append ? [...prev, ...nextItems] : nextItems));
        setSeeAllPage(pageNum);
        setSeeAllHasMore(fullListMode === 'saved' ? false : Boolean(res.pagination?.hasMore));
      } catch (err: any) {
        setError(err?.message || 'Unable to load filtered news.');
      } finally {
        setSeeAllLoading(false);
      }
    },
    [
      fullListMode,
      navTab,
      selectedCategory,
      filterDistrict,
      searchQuery,
      filterDateFrom,
      filterDateTo,
      sortOption
    ]
  );

  useEffect(() => {
    if (fullListMode !== 'none') {
      loadSeeAllFeed(1, false);
    }
  }, [fullListMode, loadSeeAllFeed]);

  const handleToggleBookmark = (newsId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const updated = toggleBookmarkedNewsId(newsId);
    setBookmarkedIds(updated);
    showToast(updated.includes(newsId) ? 'Saved to your reading bookmarks' : 'Removed from bookmarks');
  };

  const handleShareArticle = async (article: PublicNewsPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const shareText = `${article.headline} — ${article.location} | Read on Spotlight360`;
    const shareUrl = `${window.location.origin}/?news=${encodeURIComponent(article.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: article.headline, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        showToast('News link copied to clipboard');
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const handleViewUpdated = (newsId: string, updatedViews: number) => {
    const updater = (arr: PublicNewsPost[]) =>
      arr.map((p) => (p.id === newsId ? { ...p, viewsCount: updatedViews } : p));
    setBreakingNews(updater);
    setTrendingNews(updater);
    setLatestNews(updater);
    setLocalUpdates(updater);
    setSeeAllItems(updater);
    setActiveArticle((prev) =>
      prev && prev.id === newsId ? { ...prev, viewsCount: updatedViews } : prev
    );
  };

  const activeBreakingHero =
    breakingNews.length > 0 ? breakingNews[breakingIndex % breakingNews.length] : null;

  const displayedLatest = latestNews;

  return (
    <div
      style={{
        background: '#F5F5F7',
        minHeight: '100%',
        paddingBottom: '28px',
        color: '#10152E',
        fontFamily: 'inherit'
      }}
    >
      {/* 1. STICKY CATEGORY NAVIGATION PILLS */}
      <div
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 25,
          background: '#FFFFFF',
          borderBottom: '1px solid #E5E7EB',
          padding: '8px 12px'
        }}
      >
        <div
          ref={navScrollRef}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            overflowX: 'auto',
            scrollbarWidth: 'none'
          }}
        >
          {NEWS_FEED_NAV_TABS.map((tab) => {
            const isActive = navTab === tab;
            const meta = NAV_TAB_META[tab];
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setNavTab(tab);
                  if (fullListMode === 'saved') setFullListMode('none');
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '6px 13px',
                  borderRadius: '999px',
                  fontSize: '12px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                  cursor: 'pointer',
                  transition: 'all 0.16s ease',
                  border: isActive ? '1px solid #F4510B' : '1px solid #E5E7EB',
                  background: isActive ? '#F4510B' : '#F5F5F7',
                  color: isActive ? '#FFFFFF' : '#10152E',
                  boxShadow: isActive ? '0 3px 10px rgba(244, 81, 11, 0.25)' : 'none'
                }}
              >
                {meta.icon}
                <span>{meta.label}</span>
              </button>
            );
          })}
        </div>

        {/* 2. COMPACT ACTION & SEARCH UTILITY BAR */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            marginTop: '8px',
            flexWrap: 'wrap'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={onOpenSubmitNews}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '8px',
                background: '#FFF1E8',
                color: '#F4510B',
                border: '1px solid #FED7AA',
                fontSize: '11px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              <Plus size={13} />
              <span>Post News</span>
            </button>

            <button
              type="button"
              onClick={onOpenCreatorPortal}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 10px',
                borderRadius: '8px',
                background: '#10152E',
                color: '#FFFFFF',
                border: 'none',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <BadgeCheck size={13} color="#F4510B" />
              <span>News Creator</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() => {
                setFullListMode((m) => (m === 'saved' ? 'none' : 'saved'));
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 9px',
                borderRadius: '8px',
                background: fullListMode === 'saved' ? '#F4510B' : '#F5F5F7',
                color: fullListMode === 'saved' ? '#FFFFFF' : '#10152E',
                border: '1px solid #E5E7EB',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Bookmark size={12} />
              <span>Saved ({bookmarkedIds.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilters((s) => !s)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '5px 9px',
                borderRadius: '8px',
                background: showFilters ? '#10152E' : '#F5F5F7',
                color: showFilters ? '#FFFFFF' : '#10152E',
                border: '1px solid #E5E7EB',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <SlidersHorizontal size={12} />
              <span>Search & Filter</span>
            </button>
          </div>
        </div>

        {/* EXPANDABLE SEARCH & ADVANCED FILTER PANEL */}
        {showFilters && (
          <div
            style={{
              marginTop: '10px',
              padding: '10px',
              background: '#F5F5F7',
              borderRadius: '12px',
              border: '1px solid #E5E7EB',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: '#FFFFFF',
                  border: '1px solid #D1D5DB',
                  borderRadius: '8px',
                  padding: '6px 10px'
                }}
              >
                <Search size={14} color="#6B7280" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search headline, location, district, creator..."
                  style={{
                    width: '100%',
                    border: 'none',
                    outline: 'none',
                    fontSize: '12px',
                    color: '#10152E',
                    background: 'transparent'
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                  >
                    <X size={13} color="#6B7280" />
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setFullListMode('latest');
                  loadSeeAllFeed(1, false);
                }}
                style={{
                  background: '#F4510B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '7px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Search
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                gap: '6px'
              }}
            >
              <select
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value as NewsSortOption)}
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#10152E'
                }}
              >
                <option value="latest">Sort: Latest</option>
                <option value="trending">Sort: Trending</option>
                <option value="most_viewed">Sort: Most Viewed</option>
              </select>

              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#10152E'
                }}
              >
                <option value="All">Category: All</option>
                {NEWS_POST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={filterDistrict}
                onChange={(e) => setFilterDistrict(e.target.value)}
                placeholder="District filter..."
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  fontSize: '11px',
                  color: '#10152E'
                }}
              />

              <input
                type="date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
                title="From Date"
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  fontSize: '11px',
                  color: '#10152E'
                }}
              />

              <input
                type="date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
                title="To Date"
                style={{
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1px solid #D1D5DB',
                  background: '#FFFFFF',
                  fontSize: '11px',
                  color: '#10152E'
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* MAIN CONTENT BODY */}
      <div style={{ padding: '12px' }}>
        {error && (
          <div
            style={{
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              borderRadius: '12px',
              padding: '12px',
              marginBottom: '12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              fontSize: '12px',
              color: '#991B1B'
            }}
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadHomeFeed}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                background: '#B91C1C',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: '8px',
                padding: '5px 10px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <RefreshCw size={12} />
              Retry
            </button>
          </div>
        )}

        {/* SEE ALL / SAVED / SEARCH RESULTS SUB-VIEW */}
        {fullListMode !== 'none' ? (
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '12px'
              }}
            >
              <button
                type="button"
                onClick={() => setFullListMode('none')}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: '#FFFFFF',
                  border: '1px solid #E5E7EB',
                  borderRadius: '999px',
                  padding: '6px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  color: '#10152E',
                  cursor: 'pointer'
                }}
              >
                <ChevronLeft size={15} />
                Back to News Feed
              </button>

              <span style={{ fontSize: '13px', fontWeight: 800, color: '#10152E', textTransform: 'uppercase' }}>
                {fullListMode === 'trending'
                  ? 'All Trending News'
                  : fullListMode === 'saved'
                  ? 'Saved Bookmarks'
                  : 'All Latest News'}
              </span>
            </div>

            {seeAllLoading && seeAllItems.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#6B7280', fontSize: '13px' }}>
                Loading stories...
              </div>
            ) : seeAllItems.length === 0 ? (
              <div
                style={{
                  background: '#FFFFFF',
                  borderRadius: '16px',
                  padding: '32px 18px',
                  textAlign: 'center',
                  border: '1px solid #E5E7EB'
                }}
              >
                <Newspaper size={32} color="#F4510B" style={{ margin: '0 auto 10px' }} />
                <div style={{ fontSize: '15px', fontWeight: 800, marginBottom: '4px' }}>
                  No matching news found
                </div>
                <div style={{ fontSize: '12px', color: '#6B7280' }}>
                  Try clearing search keywords or switching category filters.
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {seeAllItems.map((item) => {
                  const badge = getCategoryBadgeStyle(item.category);
                  return (
                    <div
                      key={item.id}
                      onClick={() => setActiveArticle(item)}
                      style={{
                        background: '#FFFFFF',
                        borderRadius: '14px',
                        padding: '10px',
                        border: '1px solid #E5E7EB',
                        display: 'flex',
                        gap: '12px',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(16, 21, 46, 0.04)'
                      }}
                    >
                      <img
                        src={item.thumbnail}
                        alt={item.headline}
                        style={{
                          width: '112px',
                          height: '86px',
                          borderRadius: '10px',
                          objectFit: 'cover',
                          flexShrink: 0
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                            <span
                              style={{
                                background: badge.bg,
                                color: badge.color,
                                fontSize: '10px',
                                fontWeight: 800,
                                padding: '2px 8px',
                                borderRadius: '6px'
                              }}
                            >
                              {item.category}
                            </span>
                            {item.isBreaking && (
                              <span
                                style={{
                                  background: '#EF4444',
                                  color: '#FFFFFF',
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: '6px'
                                }}
                              >
                                Breaking
                              </span>
                            )}
                          </div>
                          <h4
                            style={{
                              margin: '0 0 4px',
                              fontSize: '14px',
                              fontWeight: 800,
                              color: '#10152E',
                              lineHeight: 1.32,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}
                          >
                            {item.headline}
                          </h4>
                          <p
                            style={{
                              margin: 0,
                              fontSize: '12px',
                              color: '#4B5563',
                              lineHeight: 1.4,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}
                          >
                            {item.description}
                          </p>
                        </div>
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            marginTop: '6px',
                            fontSize: '11px',
                            color: '#6B7280'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#10152E', fontWeight: 600 }}>
                              <MapPin size={11} color="#F4510B" />
                              {item.location}
                            </span>
                            <span>{formatNewsTimeAgo(item.publishedAt)}</span>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 700, color: '#10152E' }}>
                              <Eye size={11} />
                              {formatViewsCompact(item.viewsCount)}
                            </span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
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
                              onClick={(e) => handleShareArticle(item, e)}
                              style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px' }}
                            >
                              <Share2 size={14} color="#6B7280" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}

                {seeAllHasMore && (
                  <button
                    type="button"
                    disabled={seeAllLoading}
                    onClick={() => loadSeeAllFeed(seeAllPage + 1, true)}
                    style={{
                      marginTop: '6px',
                      width: '100%',
                      padding: '11px',
                      borderRadius: '12px',
                      border: '1px solid #F4510B',
                      background: '#FFFFFF',
                      color: '#F4510B',
                      fontSize: '13px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {seeAllLoading ? 'Loading...' : 'Load More News'}
                  </button>
                )}
              </div>
            )}
          </div>
        ) : (
          /* STANDARD NEWS PORTAL HOME */
          <>
            {/* SECTION A: BREAKING NEWS HERO CARD */}
            {loading && !activeBreakingHero ? (
              <div
                style={{
                  height: '280px',
                  borderRadius: '16px',
                  background: '#E5E7EB',
                  marginBottom: '16px',
                  opacity: 0.6
                }}
              />
            ) : activeBreakingHero ? (
              <div
                onClick={() => setActiveArticle(activeBreakingHero)}
                style={{
                  background: '#FFFFFF',
                  borderRadius: '16px',
                  overflow: 'hidden',
                  border: '1px solid #E5E7EB',
                  boxShadow: '0 4px 16px rgba(16, 21, 46, 0.08)',
                  marginBottom: '18px',
                  cursor: 'pointer'
                }}
              >
                <div style={{ position: 'relative', width: '100%', height: '205px', background: '#10152E' }}>
                  <img
                    src={activeBreakingHero.thumbnail}
                    alt={activeBreakingHero.headline}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                  {/* Floating Red/Orange Breaking Badge */}
                  <div
                    style={{
                      position: 'absolute',
                      top: '12px',
                      left: '12px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      background: 'linear-gradient(135deg, #EF4444, #F4510B)',
                      color: '#FFFFFF',
                      padding: '5px 12px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: 800,
                      boxShadow: '0 4px 12px rgba(239, 68, 68, 0.35)'
                    }}
                  >
                    <Zap size={13} fill="#FFFFFF" />
                    <span>Breaking News</span>
                  </div>

                  {breakingNews.length > 1 && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        background: 'rgba(16, 21, 46, 0.78)',
                        color: '#FFFFFF',
                        borderRadius: '999px',
                        padding: '3px 7px',
                        fontSize: '11px',
                        fontWeight: 700
                      }}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setBreakingIndex((i) => (i - 1 + breakingNews.length) % breakingNews.length)
                        }
                        style={{ border: 'none', background: 'transparent', color: '#FFFFFF', cursor: 'pointer', display: 'flex' }}
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span>
                        {(breakingIndex % breakingNews.length) + 1}/{breakingNews.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBreakingIndex((i) => (i + 1) % breakingNews.length)}
                        style={{ border: 'none', background: 'transparent', color: '#FFFFFF', cursor: 'pointer', display: 'flex' }}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </div>

                <div style={{ padding: '14px 14px 12px' }}>
                  <h2
                    style={{
                      margin: '0 0 6px',
                      fontSize: '18px',
                      fontWeight: 800,
                      color: '#10152E',
                      lineHeight: 1.32
                    }}
                  >
                    {activeBreakingHero.headline}
                  </h2>
                  <p
                    style={{
                      margin: '0 0 12px',
                      fontSize: '13px',
                      color: '#4B5563',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden'
                    }}
                  >
                    {activeBreakingHero.description}
                  </p>

                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      flexWrap: 'wrap'
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        fontSize: '11px',
                        color: '#4B5563',
                        flexWrap: 'wrap'
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 700, color: '#10152E' }}>
                        <MapPin size={12} color="#F4510B" />
                        {activeBreakingHero.location}, {activeBreakingHero.district}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <Clock size={12} />
                        {formatNewsTimeAgo(activeBreakingHero.publishedAt)}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                        <BookOpen size={12} />
                        {activeBreakingHero.readingTimeMinutes} min read
                      </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <button
                        type="button"
                        onClick={(e) => handleToggleBookmark(activeBreakingHero.id, e)}
                        title="Bookmark"
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '999px',
                          border: '1px solid #E5E7EB',
                          background: bookmarkedIds.includes(activeBreakingHero.id) ? '#FFF7ED' : '#F5F5F7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <Bookmark
                          size={14}
                          color={bookmarkedIds.includes(activeBreakingHero.id) ? '#F4510B' : '#10152E'}
                          fill={bookmarkedIds.includes(activeBreakingHero.id) ? '#F4510B' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleShareArticle(activeBreakingHero, e)}
                        title="Share"
                        style={{
                          width: '30px',
                          height: '30px',
                          borderRadius: '999px',
                          border: '1px solid #E5E7EB',
                          background: '#F5F5F7',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer'
                        }}
                      >
                        <Share2 size={14} color="#10152E" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* SECTION B: TRENDING IN YOUR AREA */}
            <div style={{ marginBottom: '20px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '10px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <TrendingUp size={17} color="#F4510B" />
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '14px',
                      fontWeight: 900,
                      letterSpacing: '0.3px',
                      color: '#10152E',
                      textTransform: 'uppercase'
                    }}
                  >
                    TRENDING IN YOUR AREA
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFullListMode('trending')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    border: 'none',
                    background: 'transparent',
                    color: '#F4510B',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  <span>See All</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {trendingNews.length === 0 && !loading ? (
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '14px',
                    padding: '18px',
                    textAlign: 'center',
                    fontSize: '12px',
                    color: '#6B7280',
                    border: '1px solid #E5E7EB'
                  }}
                >
                  No trending news approved in your area yet.
                </div>
              ) : (
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                    gap: '10px'
                  }}
                >
                  {trendingNews.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setActiveArticle(item)}
                      style={{
                        background: '#FFFFFF',
                        borderRadius: '14px',
                        overflow: 'hidden',
                        border: '1px solid #E5E7EB',
                        boxShadow: '0 2px 8px rgba(16, 21, 46, 0.05)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column'
                      }}
                    >
                      <div style={{ position: 'relative', height: '108px', background: '#E5E7EB' }}>
                        <img
                          src={item.thumbnail}
                          alt={item.headline}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />
                        <span
                          style={{
                            position: 'absolute',
                            top: '6px',
                            left: '6px',
                            background: 'rgba(16, 21, 46, 0.78)',
                            color: '#FFFFFF',
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px'
                          }}
                        >
                          <TrendingUp size={10} color="#F4510B" />
                          {item.location}
                        </span>
                      </div>
                      <div style={{ padding: '9px 10px', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                        <h4
                          style={{
                            margin: '0 0 8px',
                            fontSize: '13px',
                            fontWeight: 800,
                            color: '#10152E',
                            lineHeight: 1.32,
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden'
                          }}
                        >
                          {item.headline}
                        </h4>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#4B5563', fontWeight: 600 }}>
                          <Eye size={12} color="#10152E" />
                          <span>{formatViewsCompact(item.viewsCount)} Views</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SECTION C: LATEST NEWS */}
            <div style={{ marginBottom: '20px' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Newspaper size={17} color="#F4510B" />
                  <h3
                    style={{
                      margin: 0,
                      fontSize: '14px',
                      fontWeight: 900,
                      letterSpacing: '0.3px',
                      color: '#10152E',
                      textTransform: 'uppercase'
                    }}
                  >
                    LATEST NEWS
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setFullListMode('latest')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    border: 'none',
                    background: 'transparent',
                    color: '#F4510B',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  <span>See All</span>
                  <ArrowRight size={13} />
                </button>
              </div>

              {/* 11-Category Horizontal Filter Chips */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  overflowX: 'auto',
                  paddingBottom: '8px',
                  scrollbarWidth: 'none'
                }}
              >
                {['All', ...NEWS_POST_CATEGORIES].map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        flexShrink: 0,
                        cursor: 'pointer',
                        border: active ? '1px solid #10152E' : '1px solid #E5E7EB',
                        background: active ? '#10152E' : '#FFFFFF',
                        color: active ? '#FFFFFF' : '#374151'
                      }}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {displayedLatest.length === 0 && !loading ? (
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '16px',
                    padding: '28px 16px',
                    textAlign: 'center',
                    border: '1px solid #E5E7EB'
                  }}
                >
                  <Newspaper size={30} color="#F4510B" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '15px', fontWeight: 800, marginBottom: '4px' }}>
                    No Approved News Stories Yet
                  </div>
                  <div style={{ fontSize: '12px', color: '#6B7280', marginBottom: '12px' }}>
                    Be the first to submit a local report in {activeAreaName}! Submissions go live after Admin review.
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSubmitNews}
                    style={{
                      background: '#F4510B',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '9px 16px',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    Submit First News Report
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {displayedLatest.map((item, idx) => {
                    const badge = getCategoryBadgeStyle(item.category);
                    const matchingFeedAd = idx === 1 && feedAds.length > 0 ? feedAds[0] : null;
                    return (
                      <React.Fragment key={item.id}>
                        <div
                          onClick={() => setActiveArticle(item)}
                          style={{
                            background: '#FFFFFF',
                            borderRadius: '14px',
                            padding: '10px',
                            border: '1px solid #E5E7EB',
                            display: 'flex',
                            gap: '12px',
                            cursor: 'pointer',
                            boxShadow: '0 2px 8px rgba(16, 21, 46, 0.04)'
                          }}
                        >
                          <img
                            src={item.thumbnail}
                            alt={item.headline}
                            style={{
                              width: '112px',
                              height: '86px',
                              borderRadius: '10px',
                              objectFit: 'cover',
                              flexShrink: 0,
                              background: '#E5E7EB'
                            }}
                          />
                          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                            <div>
                              <span
                                style={{
                                  display: 'inline-block',
                                  background: badge.bg,
                                  color: badge.color,
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                  marginBottom: '4px'
                                }}
                              >
                                {item.category}
                              </span>
                              <h4
                                style={{
                                  margin: '0 0 4px',
                                  fontSize: '14px',
                                  fontWeight: 800,
                                  color: '#10152E',
                                  lineHeight: 1.32,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden'
                                }}
                              >
                                {item.headline}
                              </h4>
                              <p
                                style={{
                                  margin: 0,
                                  fontSize: '12px',
                                  color: '#4B5563',
                                  lineHeight: 1.38,
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden'
                                }}
                              >
                                {item.description}
                              </p>
                            </div>

                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: '6px',
                                marginTop: '6px',
                                fontSize: '11px',
                                color: '#6B7280'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: '#10152E', fontWeight: 600 }}>
                                  <MapPin size={11} color="#F4510B" />
                                  {item.location}
                                </span>
                                <span>|</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                  <Clock size={11} />
                                  {formatNewsTimeAgo(item.publishedAt)}
                                </span>
                                <span>|</span>
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 700, color: '#10152E' }}>
                                  <Eye size={11} />
                                  {formatViewsCompact(item.viewsCount)}
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => handleShareArticle(item, e)}
                                title="Share"
                                style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px' }}
                              >
                                <Share2 size={14} color="#6B7280" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* INLINE ADVERTISEMENT PROMO BANNER (Matches Spotlight360 reference layout) */}
                        {idx === 1 && (
                          <div
                            style={{
                              background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
                              border: '1px solid #FCD34D',
                              borderRadius: '14px',
                              padding: '12px 14px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: '10px',
                              boxShadow: '0 2px 10px rgba(245, 158, 11, 0.14)'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <div
                                style={{
                                  width: '40px',
                                  height: '40px',
                                  borderRadius: '12px',
                                  background: '#FFFFFF',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: '#F4510B',
                                  flexShrink: 0,
                                  boxShadow: '0 2px 6px rgba(244, 81, 11, 0.16)'
                                }}
                              >
                                <Megaphone size={20} />
                              </div>
                              <div>
                                <div style={{ fontSize: '13px', fontWeight: 900, color: '#10152E', lineHeight: 1.25 }}>
                                  Grow Your Business with <span style={{ color: '#F4510B' }}>Spotlight360</span>
                                </div>
                                <div style={{ fontSize: '11px', color: '#78350F', marginTop: '2px' }}>
                                  Reach hyperlocal readers across {activeDistrictName}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={onOpenAdvertise}
                              style={{
                                background: '#F4510B',
                                color: '#FFFFFF',
                                border: 'none',
                                borderRadius: '999px',
                                padding: '8px 13px',
                                fontSize: '11px',
                                fontWeight: 800,
                                whiteSpace: 'nowrap',
                                cursor: 'pointer',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                flexShrink: 0
                              }}
                            >
                              <span>Advertise Now</span>
                              <ArrowRight size={12} />
                            </button>
                          </div>
                        )}

                        {matchingFeedAd && (
                          <FeedAdCard
                            ad={matchingFeedAd}
                            onAdClick={onAdClick}
                            onAdImpression={onAdImpression}
                          />
                        )}
                      </React.Fragment>
                    );
                  })}

                  {/* Show Promo Banner even when fewer than 2 Latest News posts exist */}
                  {displayedLatest.length === 1 && (
                    <div
                      style={{
                        background: 'linear-gradient(135deg, #FEF3C7 0%, #FDE68A 100%)',
                        border: '1px solid #FCD34D',
                        borderRadius: '14px',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div
                          style={{
                            width: '38px',
                            height: '38px',
                            borderRadius: '10px',
                            background: '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: '#F4510B',
                            flexShrink: 0
                          }}
                        >
                          <Megaphone size={18} />
                        </div>
                        <div style={{ fontSize: '13px', fontWeight: 900, color: '#10152E' }}>
                          Grow Your Business with <span style={{ color: '#F4510B' }}>Spotlight360</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onOpenAdvertise}
                        style={{
                          background: '#F4510B',
                          color: '#FFFFFF',
                          border: 'none',
                          borderRadius: '999px',
                          padding: '7px 12px',
                          fontSize: '11px',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        Advertise Now →
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SECTION D: MORE LOCAL UPDATES (Location Switcher Pills) */}
            <div style={{ marginBottom: '22px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '10px' }}>
                <MapPin size={16} color="#F4510B" />
                <h3
                  style={{
                    margin: 0,
                    fontSize: '14px',
                    fontWeight: 900,
                    letterSpacing: '0.3px',
                    color: '#10152E',
                    textTransform: 'uppercase'
                  }}
                >
                  MORE LOCAL UPDATES
                </h3>
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  paddingBottom: '10px'
                }}
              >
                {localLocations.map((loc) => {
                  const active = selectedLocalChip.toLowerCase() === loc.toLowerCase();
                  return (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setSelectedLocalChip(loc)}
                      style={{
                        padding: '6px 14px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        cursor: 'pointer',
                        border: active ? '1px solid #F4510B' : '1px solid #D1D5DB',
                        background: active ? '#F4510B' : '#E5E7EB',
                        color: active ? '#FFFFFF' : '#10152E'
                      }}
                    >
                      {loc}
                    </button>
                  );
                })}
              </div>

              {localUpdates.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {localUpdates.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => setActiveArticle(item)}
                      style={{
                        background: '#FFFFFF',
                        borderRadius: '12px',
                        padding: '10px 12px',
                        border: '1px solid #E5E7EB',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#10152E', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.headline}
                        </div>
                        <div style={{ fontSize: '11px', color: '#6B7280', marginTop: '2px' }}>
                          {item.location} • {formatNewsTimeAgo(item.publishedAt)} • {formatViewsCompact(item.viewsCount)} views
                        </div>
                      </div>
                      <ChevronRight size={16} color="#F4510B" style={{ flexShrink: 0 }} />
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '12px',
                    padding: '12px',
                    fontSize: '12px',
                    color: '#6B7280',
                    border: '1px solid #E5E7EB'
                  }}
                >
                  No local updates published yet for {selectedLocalChip}.
                </div>
              )}
            </div>

            {/* SECTION E: COEXISTING COMMUNITY VIDEO REPORTS (Preserves normal user reels/videos in Feed) */}
            {legacyFeedPosts.length > 0 && (
              <div style={{ marginTop: '8px' }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Film size={16} color="#F4510B" />
                    <h3
                      style={{
                        margin: 0,
                        fontSize: '14px',
                        fontWeight: 900,
                        letterSpacing: '0.3px',
                        color: '#10152E',
                        textTransform: 'uppercase'
                      }}
                    >
                      COMMUNITY VIDEO REPORTS
                    </h3>
                  </div>
                </div>
                {legacyFeedPosts.slice(0, 6).map((post) => (
                  <NewsCard
                    key={post.id}
                    post={post}
                    onLike={onLikeLegacyPost}
                    onSave={onSaveLegacyPost}
                    onOpenComments={onOpenCommentsLegacy}
                    onOpenSpots={onOpenPostInSpots}
                    onShare={onShareLegacyPost}
                    onReportCopyright={onReportCopyrightLegacy}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* ARTICLE DETAIL READER MODAL */}
      {activeArticle && (
        <NewsArticleModal
          article={activeArticle}
          isBookmarked={bookmarkedIds.includes(activeArticle.id)}
          onToggleBookmark={(id) => handleToggleBookmark(id)}
          onShare={(art) => handleShareArticle(art)}
          onRecordView={(id) => newsFeedService.recordView(id)}
          onViewRecorded={handleViewUpdated}
          onClose={() => setActiveArticle(null)}
        />
      )}

      {/* MINI TOAST NOTIFICATION */}
      {toastMsg && (
        <div
          style={{
            position: 'fixed',
            bottom: '84px',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#10152E',
            color: '#FFFFFF',
            padding: '8px 16px',
            borderRadius: '999px',
            fontSize: '12px',
            fontWeight: 700,
            zIndex: 95,
            boxShadow: '0 8px 20px rgba(16, 21, 46, 0.25)'
          }}
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
};
