import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  MapPin,
  Clock,
  BookOpen,
  Eye,
  Share2,
  Bookmark,
  Zap,
  ShieldCheck,
  ExternalLink
} from 'lucide-react';
import type { PublicNewsPost } from '../../types/newsFeed';
import {
  classifyVideoFailure,
  reportVideoPlaybackError
} from '../../services/videoPlaybackMonitor';

interface NewsArticleModalProps {
  article: PublicNewsPost;
  isBookmarked: boolean;
  onToggleBookmark: (newsId: string) => void;
  onShare: (article: PublicNewsPost) => void;
  onViewRecorded?: (newsId: string, updatedViews: number) => void;
  onRecordView: (newsId: string) => Promise<{ views_count: number; incremented: boolean }>;
  onClose: () => void;
}

export function formatNewsTimeAgo(iso?: string | null): string {
  if (!iso) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} hour${diffHr > 1 ? 's' : ''} ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  return new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

export function formatViewsCompact(views?: number): string {
  const n = Number(views || 0);
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

export const NewsArticleModal: React.FC<NewsArticleModalProps> = ({
  article,
  isBookmarked,
  onToggleBookmark,
  onShare,
  onViewRecorded,
  onRecordView,
  onClose
}) => {
  const [videoFailed, setVideoFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const networkRetriedRef = useRef(false);

  useEffect(() => {
    setVideoFailed(false);
    networkRetriedRef.current = false;
    return () => {
      const v = videoRef.current;
      if (v) {
        try {
          v.pause();
          v.removeAttribute('src');
          v.load();
        } catch {}
      }
    };
  }, [article.id, article.videoUrl]);

  useEffect(() => {
    let active = true;
    onRecordView(article.id)
      .then((res) => {
        if (active && typeof res.views_count === 'number' && res.views_count >= article.viewsCount) {
          onViewRecorded?.(article.id, res.views_count);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [article.id]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(16, 21, 46, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-end',
        padding: 0
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '94vh',
          background: '#FFFFFF',
          borderTopLeftRadius: '22px',
          borderTopRightRadius: '22px',
          overflowY: 'auto',
          boxShadow: '0 -12px 40px rgba(16, 21, 46, 0.25)',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Top Sticky Header */}
        <div
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 5,
            background: 'rgba(255, 255, 255, 0.96)',
            backdropFilter: 'blur(8px)',
            borderBottom: '1px solid #E5E7EB',
            padding: '12px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            {article.isBreaking && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'linear-gradient(135deg, #EF4444, #F4510B)',
                  color: '#FFFFFF',
                  fontSize: '11px',
                  fontWeight: 800,
                  padding: '4px 10px',
                  borderRadius: '999px'
                }}
              >
                <Zap size={12} fill="#FFFFFF" />
                Breaking News
              </span>
            )}
            <span
              style={{
                background: '#FFF7ED',
                color: '#F4510B',
                border: '1px solid #FFEDD5',
                fontSize: '11px',
                fontWeight: 700,
                padding: '4px 10px',
                borderRadius: '999px'
              }}
            >
              {article.category}
            </span>
            <span
              style={{
                background: '#F5F5F7',
                color: '#10152E',
                fontSize: '11px',
                fontWeight: 700,
                padding: '4px 9px',
                borderRadius: '999px'
              }}
            >
              {article.language}
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              onClick={() => onToggleBookmark(article.id)}
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark article'}
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: isBookmarked ? '#FFF7ED' : '#F5F5F7',
                color: isBookmarked ? '#F4510B' : '#10152E',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <Bookmark size={16} fill={isBookmarked ? '#F4510B' : 'none'} />
            </button>
            <button
              type="button"
              onClick={() => onShare(article)}
              title="Share article"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: '#F5F5F7',
                color: '#10152E',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <Share2 size={16} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close article"
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '999px',
                border: '1px solid #E5E7EB',
                background: '#10152E',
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
        </div>

        {/* Media (Video or Thumbnail) */}
        {(article.videoUrl && !videoFailed) || article.thumbnail ? (
          <div style={{ background: '#10152E', position: 'relative' }}>
            {article.videoUrl && !videoFailed ? (
              <video
                ref={videoRef}
                src={article.videoUrl}
                poster={article.thumbnail}
                controls
                playsInline
                onError={(e) => {
                  const classified = classifyVideoFailure(e.currentTarget, article.videoUrl || '');
                  if (classified.shouldIgnore) return;
                  if (classified.errorType === 'network_failure' && !networkRetriedRef.current) {
                    networkRetriedRef.current = true;
                    try {
                      e.currentTarget.load();
                    } catch {}
                    return;
                  }
                  setVideoFailed(true);
                  reportVideoPlaybackError({
                    videoId: article.id,
                    section: 'News',
                    mediaUrl: article.videoUrl || '',
                    errorType: classified.errorType,
                    errorMessage: classified.errorMessage,
                    ownerId: article.creatorId || undefined,
                    ownerName: article.publisherName || article.newsSource || undefined,
                    headline: article.headline
                  });
                }}
                style={{
                  width: '100%',
                  maxHeight: '340px',
                  objectFit: 'contain',
                  display: 'block',
                  background: '#000'
                }}
              />
            ) : article.thumbnail ? (
              <img
                src={article.thumbnail}
                alt={article.headline}
                style={{
                  width: '100%',
                  maxHeight: '320px',
                  objectFit: 'cover',
                  display: 'block'
                }}
              />
            ) : null}
          </div>
        ) : null}

        {/* Article Body */}
        <div style={{ padding: '18px 18px 28px' }}>
          <h1
            style={{
              margin: '0 0 12px',
              fontSize: '20px',
              lineHeight: 1.38,
              fontWeight: 800,
              color: '#10152E'
            }}
          >
            {article.headline}
          </h1>

          {/* Meta Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: '12px',
              fontSize: '12px',
              color: '#4B5563',
              paddingBottom: '12px',
              marginBottom: '14px',
              borderBottom: '1px solid #F3F4F6'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#10152E' }}>
              <MapPin size={14} color="#F4510B" />
              {article.location}, {article.district}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <Clock size={13} />
              {formatNewsTimeAgo(article.publishedAt)}
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
              <BookOpen size={13} />
              {article.readingTimeMinutes} min read
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#10152E' }}>
              <Eye size={13} color="#F4510B" />
              {formatViewsCompact(article.viewsCount)} Views
            </span>
          </div>

          {/* Publisher Info (Strictly privacy-safe: never shows phone/email) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '8px',
              background: '#F5F5F7',
              padding: '10px 12px',
              borderRadius: '12px',
              marginBottom: '16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '999px',
                  background: article.publisherType === 'ADMIN' ? '#10152E' : '#F4510B',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  fontSize: '13px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                {article.publisherName.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '13px', fontWeight: 700, color: '#10152E' }}>
                  <span>{article.publisherName}</span>
                  {(article.publisherType === 'ADMIN' || article.publisherType === 'NEWS_CREATOR') && (
                    <ShieldCheck size={14} color="#F4510B" />
                  )}
                </div>
                <div style={{ fontSize: '11px', color: '#6B7280' }}>
                  {article.publisherType === 'ADMIN'
                    ? 'Official Spotlight360 Desk'
                    : article.publisherType === 'NEWS_CREATOR'
                    ? `News Creator${article.creatorId ? ` • ${article.creatorId}` : ''}`
                    : 'Community Contributor'}
                </div>
              </div>
            </div>

            {article.newsSource && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#374151',
                  background: '#FFFFFF',
                  padding: '4px 10px',
                  borderRadius: '999px',
                  border: '1px solid #E5E7EB'
                }}
              >
                <ExternalLink size={11} />
                <span>Source: {article.newsSource}</span>
              </div>
            )}
          </div>

          {/* Full Story Description */}
          <div
            style={{
              fontSize: '15px',
              lineHeight: 1.72,
              color: '#111827',
              whiteSpace: 'pre-line'
            }}
          >
            {article.description}
          </div>

          <div
            style={{
              marginTop: '20px',
              paddingTop: '14px',
              borderTop: '1px solid #E5E7EB',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: '12px',
              color: '#6B7280'
            }}
          >
            <span>
              Published: {new Date(article.publishedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
            </span>
            <span>{article.state}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
