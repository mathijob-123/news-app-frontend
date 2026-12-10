import React, { useRef, useState, useEffect } from 'react';
import { ExternalLink, Megaphone, Volume2, VolumeX, Sparkles, CheckCircle2 } from 'lucide-react';
import type { Advertisement } from '../../types';
import {
  classifyVideoFailure,
  reportVideoPlaybackError
} from '../../services/videoPlaybackMonitor';

interface FeedAdCardProps {
  ad: Advertisement;
  onAdClick?: (ad: Advertisement) => void;
  onAdImpression?: (ad: Advertisement) => void;
}

export const FeedAdCard: React.FC<FeedAdCardProps> = ({
  ad,
  onAdClick,
  onAdImpression
}) => {
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasTrackedImpression = useRef(false);
  const failureReportedRef = useRef(false);

  const handleAdVideoFailure = (errorType: ReturnType<typeof classifyVideoFailure>['errorType'], errorMessage: string) => {
    setAutoplayBlocked(false);
    setVideoFailed(true);
    if (failureReportedRef.current) return;
    failureReportedRef.current = true;
    reportVideoPlaybackError({
      videoId: ad.id,
      section: 'News',
      mediaUrl: ad.mediaUrl || '',
      errorType,
      errorMessage,
      ownerName: ad.advertiserName,
      headline: ad.title
    });
  };

  useEffect(() => {
    setVideoFailed(false);
    failureReportedRef.current = false;
  }, [ad.id, ad.mediaUrl]);

  // IntersectionObserver to auto-play when 50% in view, pause when scrolled away, and track impressions
  useEffect(() => {
    if (!cardRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            if (!hasTrackedImpression.current) {
              hasTrackedImpression.current = true;
              onAdImpression?.(ad);
            }

            // Auto-play video ad when in view
            if (ad.adType === 'video' && videoRef.current && videoRef.current.paused) {
              videoRef.current.muted = isMuted;
              videoRef.current
                .play()
                .then(() => {
                  setAutoplayBlocked(false);
                  window.dispatchEvent(
                    new CustomEvent('lp:feed-video-playing', { detail: { id: ad.id } })
                  );
                })
                .catch((err) => {
                  if (err?.name === 'AbortError') return;
                  if (err?.name === 'NotAllowedError') {
                    if (!isMuted) setAutoplayBlocked(true);
                    return;
                  }
                  const c = classifyVideoFailure(videoRef.current, ad.mediaUrl || '', err);
                  if (!c.shouldIgnore) {
                    handleAdVideoFailure(c.errorType, c.errorMessage);
                  }
                });
            }
          } else if (!entry.isIntersecting || entry.intersectionRatio < 0.25) {
            // Auto-pause video ad when scrolled out of view
            if (ad.adType === 'video' && videoRef.current && !videoRef.current.paused) {
              videoRef.current.pause();
            }
          }
        });
      },
      { threshold: [0, 0.25, 0.5, 0.75] }
    );

    observer.observe(cardRef.current);
    return () => {
      observer.disconnect();
      if (videoRef.current && !videoRef.current.paused) {
        videoRef.current.pause();
      }
    };
  }, [ad, onAdImpression]);

  // Pause this ad if another video plays
  useEffect(() => {
    const handleOtherPlaying = (e: Event) => {
      const customEvent = e as CustomEvent<{ id: string }>;
      if (customEvent.detail?.id !== ad.id && videoRef.current) {
        if (!videoRef.current.paused) {
          videoRef.current.pause();
        }
      }
    };

    window.addEventListener('lp:feed-video-playing', handleOtherPlaying);
    return () => {
      window.removeEventListener('lp:feed-video-playing', handleOtherPlaying);
    };
  }, [ad.id]);

  const handleClick = () => {
    onAdClick?.(ad);
    if (ad.targetUrl) {
      window.open(ad.targetUrl, '_blank', 'noopener,noreferrer');
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      const nextMuted = !videoRef.current.muted;
      videoRef.current.muted = nextMuted;
      setIsMuted(nextMuted);
      if (nextMuted) {
        setAutoplayBlocked(false);
      }
      if (videoRef.current.paused) {
        videoRef.current.play().then(() => setAutoplayBlocked(false)).catch(() => {});
      }
    }
  };

  // BANNER FORMAT
  if (ad.adType === 'banner') {
    return (
      <div
        ref={cardRef}
        onClick={handleClick}
        style={{
          background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
          borderRadius: '16px',
          border: '1px solid rgba(249, 115, 22, 0.35)',
          overflow: 'hidden',
          margin: '14px 0',
          cursor: ad.targetUrl ? 'pointer' : 'default',
          boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.3), 0 0 16px rgba(249, 115, 22, 0.12)',
          position: 'relative',
          transition: 'transform 0.2s, box-shadow 0.2s'
        }}
      >
        {/* Top Sponsored Tag Ribbon */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 14px',
            background: 'rgba(249, 115, 22, 0.12)',
            borderBottom: '1px solid rgba(249, 115, 22, 0.2)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                fontSize: '10px',
                fontWeight: 800,
                color: '#ea580c',
                background: '#fff7ed',
                padding: '2px 8px',
                borderRadius: '999px',
                letterSpacing: '0.04em',
                textTransform: 'uppercase'
              }}
            >
              <Megaphone size={11} />
              <span>விளம்பரம் • SPONSORED</span>
            </span>
            <span style={{ fontSize: '11px', color: '#94a3b8', fontWeight: 600 }}>
              {ad.advertiserName}
            </span>
          </div>

          <span
            style={{
              fontSize: '10px',
              color: '#fdba74',
              display: 'flex',
              alignItems: 'center',
              gap: '3px'
            }}
          >
            <Sparkles size={11} /> Featured Partner
          </span>
        </div>

        {/* Banner Media */}
        {ad.mediaUrl && (
          <div
            style={{
              position: 'relative',
              width: '100%',
              background: '#090d16',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              maxHeight: '440px'
            }}
          >
            {/* Ambient blurred backdrop for portrait/square images */}
            <div
              style={{
                position: 'absolute',
                inset: '-15px',
                backgroundImage: `url(${ad.mediaUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: 'blur(24px) brightness(0.4)',
                transform: 'scale(1.15)',
                opacity: 0.65,
                pointerEvents: 'none'
              }}
            />
            <img
              src={ad.mediaUrl}
              alt={ad.title}
              style={{
                position: 'relative',
                zIndex: 2,
                width: '100%',
                maxHeight: '440px',
                height: 'auto',
                objectFit: 'contain',
                display: 'block'
              }}
              loading="lazy"
            />
          </div>
        )}

        {/* Content & CTA Row */}
        <div
          style={{
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px'
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            <h4
              style={{
                margin: 0,
                fontSize: '13px',
                fontWeight: 700,
                color: '#f8fafc',
                lineHeight: 1.4,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical'
              }}
            >
              {ad.title}
            </h4>
          </div>

          <button
            type="button"
            style={{
              flexShrink: 0,
              background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '10px',
              padding: '8px 14px',
              fontSize: '12px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(234, 88, 12, 0.4)'
            }}
          >
            <span>{ad.callToAction || 'Learn More'}</span>
            <ExternalLink size={12} />
          </button>
        </div>
      </div>
    );
  }

  // NATIVE FEED CARD (Image or Video)
  return (
    <article
      ref={cardRef}
      className="feed-card"
      style={{
        border: '1px solid rgba(249, 115, 22, 0.35)',
        background: '#ffffff',
        position: 'relative',
        boxShadow: '0 8px 24px -4px rgba(234, 88, 12, 0.12), 0 2px 6px rgba(0, 0, 0, 0.04)'
      }}
    >
      {/* 1. Header with Sponsored Badge */}
      <div className="feed-card-header" style={{ padding: '12px 14px 8px' }}>
        <div className="reporter-badge-group">
          <div
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #ea580c 0%, #fb923c 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#ffffff',
              fontSize: '16px',
              fontWeight: 800,
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(234, 88, 12, 0.3)'
            }}
          >
            {ad.advertiserName.charAt(0).toUpperCase()}
          </div>
          <div className="reporter-meta">
            <div className="reporter-name-row" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ fontWeight: 800, fontSize: '13px', color: 'var(--text-primary)' }}>
                {ad.advertiserName}
              </span>
              <CheckCircle2 size={13} color="#ea580c" fill="#fff7ed" />
            </div>
            <div className="reporter-sub-row" style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
              <span>Verified Commercial Partner</span>
              {ad.targetLocation.district && ad.targetLocation.district !== 'All' && (
                <>
                  <span>•</span>
                  <span>{ad.targetLocation.district}</span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Sponsored Pill Badge */}
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '10px',
            fontWeight: 800,
            color: '#ea580c',
            background: '#fff7ed',
            border: '1px solid #ffedd5',
            padding: '3px 9px',
            borderRadius: '999px',
            letterSpacing: '0.03em'
          }}
        >
          <Megaphone size={11} />
          <span>விளம்பரம்</span>
        </span>
      </div>

      {/* 2. Ad Media Player or Image */}
      {!(ad.adType === 'video' && videoFailed && !ad.thumbnailUrl) && (
      <div
        onClick={handleClick}
        style={{
          position: 'relative',
          width: '100%',
          maxHeight: '460px',
          background: '#090d16',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: ad.targetUrl ? 'pointer' : 'default'
        }}
      >
        {ad.adType === 'video' && !videoFailed ? (
          <>
            <video
              ref={videoRef}
              src={ad.mediaUrl}
              poster={ad.thumbnailUrl || undefined}
              playsInline
              loop
              muted={isMuted}
              onError={(e) => {
                const c = classifyVideoFailure(e.currentTarget, ad.mediaUrl || '');
                if (!c.shouldIgnore) {
                  handleAdVideoFailure(c.errorType, c.errorMessage);
                }
              }}
              style={{
                width: '100%',
                maxHeight: '460px',
                height: 'auto',
                objectFit: 'contain'
              }}
            />
            {/* Play with Sound prompt if browser blocks unmuted autoplay */}
            {autoplayBlocked && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  if (!videoRef.current) return;
                  videoRef.current.muted = false;
                  setIsMuted(false);
                  setAutoplayBlocked(false);
                  videoRef.current.play().catch(() => {});
                }}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 11,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '9px 15px',
                  borderRadius: '999px',
                  background: 'rgba(15, 23, 42, 0.85)',
                  color: '#ffffff',
                  border: '1.5px solid rgba(255, 255, 255, 0.3)',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  backdropFilter: 'blur(8px)'
                }}
              >
                <Volume2 size={15} />
                <span>Play with Sound</span>
              </button>
            )}
            {/* Audio Toggle Button */}
            <button
              onClick={toggleMute}
              style={{
                position: 'absolute',
                bottom: '10px',
                right: '10px',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'rgba(0, 0, 0, 0.65)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                backdropFilter: 'blur(8px)',
                zIndex: 10
              }}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
          </>
        ) : (
          <>
            {/* Ambient blur for portrait/square images */}
            <div
              style={{
                position: 'absolute',
                inset: '-15px',
                backgroundImage: `url(${ad.adType === 'video' ? ad.thumbnailUrl : ad.mediaUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                filter: 'blur(24px) brightness(0.4)',
                transform: 'scale(1.15)',
                opacity: 0.6,
                pointerEvents: 'none'
              }}
            />
            <img
              src={ad.adType === 'video' ? ad.thumbnailUrl || undefined : ad.mediaUrl}
              alt={ad.title}
              style={{
                position: 'relative',
                zIndex: 2,
                width: '100%',
                maxHeight: '460px',
                height: 'auto',
                objectFit: 'contain',
                display: 'block'
              }}
              loading="lazy"
            />
          </>
        )}
      </div>
      )}

      {/* 3. Ad Content & Action Bar */}
      <div style={{ padding: '12px 14px' }}>
        <h3
          onClick={handleClick}
          style={{
            fontSize: '14px',
            fontWeight: 800,
            lineHeight: 1.45,
            color: 'var(--text-primary)',
            margin: '0 0 10px 0',
            cursor: ad.targetUrl ? 'pointer' : 'default'
          }}
        >
          {ad.title}
        </h3>

        {/* CTA Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            paddingTop: '10px',
            borderTop: '1px solid #f1f5f9'
          }}
        >
          <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
            Sponsored Post
          </span>

          <button
            type="button"
            onClick={handleClick}
            style={{
              background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '999px',
              padding: '8px 18px',
              fontSize: '12px',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(234, 88, 12, 0.35)'
            }}
          >
            <span>{ad.callToAction || 'Learn More'}</span>
            <ExternalLink size={12} />
          </button>
        </div>
      </div>
    </article>
  );
};
