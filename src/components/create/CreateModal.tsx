import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Camera,
  Video as VideoIcon,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Upload,
  RefreshCw,
  Trash2,
  Check,
  Send,
  ShieldCheck,
  DollarSign,
  TrendingUp,
  MapPin,
  ShieldAlert,
  Ban
} from 'lucide-react';
import type { VideoPost, User, NewsCategory, LocationCoordinates } from '../../types';
import { apiClient } from '../../services/apiClient';
import { PRESET_LOCATIONS, getHubIdentifier } from '../../services/geoService';

interface CreateModalProps {
  currentUser: User;
  activeLocation?: LocationCoordinates;
  onClose: () => void;
  onPublishPost: (post: VideoPost) => void;
}

const CATEGORIES: { id: NewsCategory; label: string; color: string }[] = [
  { id: 'civic', label: 'Civic & Infrastructure', color: '#f59e0b' },
  { id: 'traffic', label: 'Traffic & Transit', color: '#3b82f6' },
  { id: 'safety', label: 'Safety & Emergency', color: '#ef4444' },
  { id: 'weather', label: 'Weather & Rain', color: '#06b6d4' },
  { id: 'community', label: 'Community & Life', color: '#10b981' },
  { id: 'business', label: 'Markets & Commerce', color: '#8b5cf6' },
  { id: 'sports', label: 'Sports & Events', color: '#ec4899' }
];

// Helper to format file size cleanly (never shows 0.0 MB for small images/videos)
export function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    const kb = bytes / 1024;
    return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb < 10 ? mb.toFixed(2) : mb.toFixed(1)} MB`;
}

// Helper to extract a high-quality thumbnail frame from an uploaded video file
function extractVideoThumbnail(videoFile: File): Promise<Blob | null> {
  return new Promise((resolve) => {
    try {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.muted = true;
      video.playsInline = true;
      const objectUrl = URL.createObjectURL(videoFile);
      video.src = objectUrl;

      video.onloadedmetadata = () => {
        video.currentTime = Math.min(1.0, (video.duration || 2) / 2);
      };

      video.onseeked = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = video.videoWidth || 640;
          canvas.height = video.videoHeight || 360;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            canvas.toBlob(
              (blob) => {
                URL.revokeObjectURL(objectUrl);
                resolve(blob);
              },
              'image/jpeg',
              0.85
            );
            return;
          }
        } catch {
          // Canvas error fallback
        }
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      };

      video.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

export const CreateModal: React.FC<CreateModalProps> = ({
  currentUser,
  activeLocation,
  onClose,
  onPublishPost
}) => {
  // Copyright 3-strike enforcement
  const isUploadBlocked = Boolean(
    currentUser.uploadBlocked ||
    (currentUser.copyrightStrikesCount && currentUser.copyrightStrikesCount >= 3)
  );

  // Real Uploaded File State (Strictly ONE file)
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [mediaType, setMediaType] = useState<'video' | 'image'>('video');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [thumbnailBlob, setThumbnailBlob] = useState<Blob | null>(null);
  const [formatNotice, setFormatNotice] = useState<string | null>(null);
  const [videoDuration, setVideoDuration] = useState<number>(15);

  // Form Fields
  const [headline, setHeadline] = useState('');
  const [caption, setCaption] = useState('');
  const [category, setCategory] = useState<NewsCategory>('civic');
  const [postLocation, setPostLocation] = useState<LocationCoordinates>(() => {
    return activeLocation || PRESET_LOCATIONS[0];
  });

  // Status & Progress
  const isAdmin = currentUser.role === 'admin';
  const [autoApproveAsAdmin, setAutoApproveAsAdmin] = useState<boolean>(false);
  const [isBreakingNews, setIsBreakingNews] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submittedPost, setSubmittedPost] = useState<VideoPost | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Interactive Validation & Touched Field State
  const [touched, setTouched] = useState<{
    media?: boolean;
    headline?: boolean;
    caption?: boolean;
  }>({});

  const markTouched = (field: 'media' | 'headline' | 'caption') => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  // Real-time calculated validation errors (interactive feedback as user types)
  const validationErrors = {
    media: !mediaFile
      ? 'A real video or photo file is required to broadcast citizen news.'
      : undefined,
    headline: (() => {
      const trimmed = headline.trim();
      if (!trimmed) return 'Report headline is required.';
      if (trimmed.length < 8)
        return `Headline is too brief (${trimmed.length}/8 min chars). State what happened.`;
      if (trimmed.length > 120) return 'Headline cannot exceed 120 characters.';
      return undefined;
    })(),
    caption: (() => {
      const trimmed = caption.trim();
      if (trimmed && trimmed.length < 10)
        return `Details are too brief (${trimmed.length}/10 min chars). Provide more context.`;
      return undefined;
    })()
  };

  // Clean up object URLs on unmount or file change
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Stop & mute any background videos immediately when CreateModal is mounted
  useEffect(() => {
    const pauseAllBgVideos = () => {
      window.dispatchEvent(new CustomEvent('lp:pause-all-videos'));
      document.querySelectorAll('video').forEach((v) => {
        // Do not pause preview video inside this modal
        if (!v.closest('.bottom-sheet-content')) {
          try {
            v.pause();
            v.muted = true;
          } catch {
            // ignore
          }
        }
      });
    };

    pauseAllBgVideos();
    const interval = setInterval(pauseAllBgVideos, 800);

    return () => {
      clearInterval(interval);
      window.dispatchEvent(new CustomEvent('lp:unlock-audio'));
    };
  }, []);

  // Handle single file selection (video or image)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setError(null);
    setFormatNotice(null);

    const lowerName = file.name.toLowerCase();
    const isVideo =
      file.type.startsWith('video/') ||
      /\.(mp4|mov|m4v|webm|3gp)$/i.test(lowerName);
    const isImage =
      file.type.startsWith('image/') ||
      /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(lowerName);

    if (!isVideo && !isImage) {
      setError('Please upload a valid video (MP4, MOV, WEBM) or image file (JPG, PNG, WEBP).');
      return;
    }

    if (file.size === 0) {
      setError('The selected file appears to be empty (0 bytes). Please choose a valid media file.');
      return;
    }

    // Limit video size (max 80MB) and image size (max 20MB)
    const maxSize = isVideo ? 80 * 1024 * 1024 : 20 * 1024 * 1024;
    if (file.size > maxSize) {
      setError(`Selected file is too large. Maximum size is ${isVideo ? '80MB for video' : '20MB for image'}.`);
      return;
    }

    // Revoke previous URL if any
    if (previewUrl) URL.revokeObjectURL(previewUrl);

    const newPreviewUrl = URL.createObjectURL(file);
    setMediaFile(file);
    setMediaType(isVideo ? 'video' : 'image');
    setPreviewUrl(newPreviewUrl);
    setTouched((prev) => ({ ...prev, media: true }));

    if (isVideo) {
      // Inspect first 64KB to detect iPhone HEVC (hvc1/hvcC) or QuickTime (.mov) for helpful compatibility guidance
      try {
        const headerBuf = new Uint8Array(await file.slice(0, 65536).arrayBuffer());
        let ascii = '';
        for (let i = 0; i < headerBuf.length; i++) {
          ascii += String.fromCharCode(headerBuf[i]);
        }
        const isHevc = ascii.includes('hvcC') || ascii.includes('hvc1') || ascii.includes('hev1');
        const isMov = lowerName.endsWith('.mov') || file.type === 'video/quicktime';
        if (isHevc || isMov) {
          setFormatNotice(
            'iPhone HEVC/.MOV format detected. For universal playback on all Android phones, use iPhone Camera → Formats → Most Compatible (H.264).'
          );
        }
      } catch {
        // Ignore slice probe failure
      }

      // Auto-extract real video thumbnail
      try {
        const thumb = await extractVideoThumbnail(file);
        setThumbnailBlob(thumb);
      } catch (err) {
        console.warn('Could not extract video thumbnail:', err);
      }
    } else {
      setThumbnailBlob(file);
    }
  };

  const handleRemoveMedia = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setMediaFile(null);
    setPreviewUrl(null);
    setThumbnailBlob(null);
    setFormatNotice(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setTouched((prev) => ({ ...prev, media: true }));
  };

  // Submit Citizen Report to Cloudflare R2 and Supabase PostgreSQL for Bureau Review
  const handlePublish = async () => {
    if (isUploadBlocked) {
      setError('Your upload privileges are suspended due to 3 active copyright strikes.');
      return;
    }

    setTouched({
      media: true,
      headline: true,
      caption: true
    });

    if (validationErrors.media || validationErrors.headline || validationErrors.caption) {
      setError(
        validationErrors.media ||
          validationErrors.headline ||
          validationErrors.caption ||
          'Please complete all required fields.'
      );
      return;
    }

    if (!mediaFile) {
      setError('Please upload a video or photo for your report.');
      return;
    }

    const currentMediaFile: File = mediaFile;
    setError(null);
    setIsPublishing(true);

    try {
      // 1. Upload Real Media to Cloudflare R2 with live progress tracking
      setUploadStatus(`Preparing ${mediaType} upload...`);
      const fileExt = currentMediaFile.name.split('.').pop() || (mediaType === 'video' ? 'mp4' : 'jpg');
      const mediaFilename = `spot_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${fileExt}`;
      const folder = mediaType === 'video' ? 'videos' : 'thumbnails';

      const uploadedMediaUrl = await apiClient.uploadFileToR2(
        currentMediaFile,
        mediaFilename,
        folder,
        (percent) => {
          setUploadStatus(`Uploading ${mediaType}: ${percent}%`);
        }
      );

      if (!uploadedMediaUrl || uploadedMediaUrl.startsWith('blob:')) {
        throw new Error('Media upload to cloud storage failed. Please check your connection and try again.');
      }

      // 2. Upload Thumbnail if video (never fall back to video URL inside <img>)
      let uploadedThumbnailUrl =
        mediaType === 'video'
          ? 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=600'
          : uploadedMediaUrl;
      if (mediaType === 'video' && thumbnailBlob) {
        setUploadStatus('Saving report thumbnail...');
        const thumbFilename = `thumb_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.jpg`;
        try {
          uploadedThumbnailUrl = await apiClient.uploadFileToR2(
            thumbnailBlob,
            thumbFilename,
            'thumbnails'
          );
        } catch (thumbErr) {
          console.warn('Thumbnail upload warning:', thumbErr);
        }
      }

      // 3. Register real report in Supabase PostgreSQL database
      setUploadStatus('Submitting report for Bureau Acceptance...');
      const postId = `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      const shouldAutoApprove = isAdmin && autoApproveAsAdmin;

      const resolvedLocationId = postLocation.locationId || getHubIdentifier(postLocation) || 'ponneri';
      const resolvedDistrict = postLocation.district || 'Tiruvallur';
      const resolvedTaluk = postLocation.taluk || postLocation.neighborhood || 'Ponneri';
      const resolvedArea = postLocation.area || postLocation.placeName || 'Ponneri';

      const newPostPayload: Partial<VideoPost> = {
        id: postId,
        creatorId: currentUser.id,
        creatorName: currentUser.displayName,
        creatorHandle: currentUser.handle,
        creatorAvatar: currentUser.avatar,
        creatorVerified: currentUser.verified,
        type: mediaType,
        mediaUrl: uploadedMediaUrl,
        thumbnailUrl: uploadedThumbnailUrl,
        headline: headline.trim(),
        caption: caption.trim() || headline.trim(),
        category,
        locationId: resolvedLocationId,
        district: resolvedDistrict,
        taluk: resolvedTaluk,
        area: resolvedArea,
        location: {
          locationId: resolvedLocationId,
          placeName: postLocation.placeName || 'Ponneri Town & Taluk',
          neighborhood: postLocation.neighborhood || 'Ponneri',
          lat: postLocation.lat || 13.3331,
          lng: postLocation.lng || 80.1989,
          district: resolvedDistrict,
          taluk: resolvedTaluk,
          area: resolvedArea,
          pincode: postLocation.pincode,
          radiusMeters: postLocation.radiusMeters || 5000
        },
        sourceCitation: shouldAutoApprove
          ? 'SuperAdmin Official Newsroom Broadcast'
          : 'Citizen on-ground eyewitness dispatch',
        durationSeconds: mediaType === 'video' ? videoDuration : 10,
        status: shouldAutoApprove ? 'published' : 'in_review',
        isBreaking: isBreakingNews,
        adminReviewStatus: shouldAutoApprove
          ? (isBreakingNews ? 'bounty_awarded' : 'verified_approved')
          : 'pending_review',
        adminPayoutAmount: 0,
        priceAward: 0,
        pointsAwarded: 0,
        rewardAmountInr: 0,
        rewardCredited: false,
        rpmRate: 350,
        adminBountyAwarded: 0,
        adminDisbursedDate: shouldAutoApprove ? new Date().toISOString() : undefined,
        adminReviewerDesk: shouldAutoApprove ? 'SuperAdmin Desk' : undefined,
        createdAt: new Date().toISOString(),
        viewCount: 0,
        qualifiedViewCount: 0,
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        distanceKm: 0.2
      };

      const createdPost = await apiClient.createPost(newPostPayload);
      const finalPost = createdPost || (newPostPayload as VideoPost);

      // 4. Update parent state & show Bureau Queue confirmation
      onPublishPost(finalPost);
      setIsPublishing(false);
      setUploadStatus('');
      setSubmittedPost(finalPost);
    } catch (err: any) {
      console.error('[Publish Report Error]:', err);
      setError(err.message || 'Failed to submit report. Please try again.');
      setIsPublishing(false);
      setUploadStatus('');
    }
  };

  return (
    <div className="bottom-sheet-backdrop" onClick={onClose}>
      {isUploadBlocked ? (
        <div
          className="bottom-sheet-content"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            background: '#ffffff',
            maxWidth: '520px',
            margin: '0 auto',
            borderRadius: '24px 24px 0 0',
            padding: '32px 24px',
            textAlign: 'center'
          }}
        >
          <div
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '50%',
              background: '#fef2f2',
              color: '#dc2626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 4px 14px rgba(220, 38, 38, 0.2)'
            }}
          >
            <Ban size={36} />
          </div>

          <h3 style={{ fontSize: '20px', fontWeight: 800, color: '#dc2626', marginBottom: '8px' }}>
            Upload Privileges Suspended
          </h3>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '20px',
              padding: '6px 14px',
              margin: '0 auto 16px',
              color: '#991b1b',
              fontSize: '12px',
              fontWeight: 700
            }}
          >
            <ShieldAlert size={15} />
            <span>3 Active Copyright Strikes (Limit Reached)</span>
          </div>

          <p style={{ fontSize: '13px', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '20px' }}>
            Your account has accumulated 3 active DMCA / copyright infringement strikes under Spotlight360's Community Protection Guidelines.
            In accordance with YouTube's standard 3-strike policy, you are prohibited from uploading new dispatches or publishing video content.
          </p>

          <div
            style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '16px',
              marginBottom: '24px',
              textAlign: 'left'
            }}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
              Account Status & Next Steps:
            </div>
            <ul style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.6, paddingLeft: '18px', margin: 0 }}>
              <li>Strikes expire automatically after 90 days if no further violations occur.</li>
              <li>You may submit counter-notifications or appeal wrongful claims through the Admin Bureau.</li>
              <li>If a strike is revoked or successfully appealed, upload capabilities will be restored.</li>
            </ul>
          </div>

          <button
            onClick={onClose}
            className="btn btn-secondary"
            style={{
              width: '100%',
              padding: '12px',
              borderRadius: '12px',
              fontWeight: 600,
              fontSize: '14px'
            }}
          >
            Acknowledge & Close
          </button>
        </div>
      ) : submittedPost ? (
        <div
          className="bottom-sheet-content"
          onClick={(e) => e.stopPropagation()}
          style={{
            maxHeight: '90vh',
            display: 'flex',
            flexDirection: 'column',
            background: '#ffffff',
            maxWidth: '520px',
            margin: '0 auto',
            borderRadius: '24px 24px 0 0',
            padding: '28px 24px',
            textAlign: 'center'
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '50%',
              background: '#ecfdf5',
              color: '#10b981',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 16px',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.2)'
            }}
          >
            <ShieldCheck size={34} />
          </div>

          <h3 style={{ fontSize: '19px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px' }}>
            {submittedPost?.adminReviewStatus === 'verified_approved' || submittedPost?.adminReviewStatus === 'bounty_awarded'
              ? '⚡ Dispatch Published Live!'
              : 'Report Submitted to Bureau Desk!'}
          </h3>

          <p style={{ fontSize: '12px', color: 'var(--text-secondary)', lineHeight: 1.5, marginBottom: '20px' }}>
            {submittedPost?.adminReviewStatus === 'verified_approved' || submittedPost?.adminReviewStatus === 'bounty_awarded'
              ? 'Your video dispatch has been verified and published immediately as an official Bureau broadcast. It is now streaming live across Spots and Feeds for your active district.'
              : 'Your eyewitness dispatch has been sent as a request to the Admin Bureau. Every citizen report is reviewed before going public:'}
          </p>

          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              textAlign: 'left',
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: '14px',
              padding: '16px',
              marginBottom: '22px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  background: '#eff6ff',
                  color: '#2563eb',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '2px'
                }}
              >
                <MapPin size={15} />
              </div>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  1. Geotag Calibration & Perimeter
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Admin verifies ground footage and calibrates exact coordinates and broadcast radius.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  background: '#ecfdf5',
                  color: '#059669',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '2px'
                }}
              >
                <DollarSign size={15} />
              </div>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  2. Price Award Allocation
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Admin allocates your cash reporting grant (₹50–₹500), credited directly to your Spotlight Wallet upon acceptance.
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px' }}>
              <div
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '8px',
                  background: '#eff6ff',
                  color: 'var(--brand-primary)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  marginTop: '2px'
                }}
              >
                <TrendingUp size={15} />
              </div>
              <div>
                <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)' }}>
                  3. RPM Allocation & Public Launch
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                  Admin sets your post's custom RPM (Revenue Per 1,000 views in ₹) and publishes your story live to the community.
                </div>
              </div>
            </div>
          </div>

          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              window.dispatchEvent(new CustomEvent('lp:unlock-audio'));
              onClose();
            }}
            style={{
              padding: '14px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: 800,
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '8px',
              cursor: 'pointer'
            }}
          >
            <Check size={16} />
            <span>{submittedPost?.adminReviewStatus === 'verified_approved' ? 'Close & View Feed' : 'Got It — Awaiting Bureau Review'}</span>
          </button>
        </div>
      ) : (
        <div
          className="bottom-sheet-content"
          onClick={(e) => e.stopPropagation()}
          style={{
            height: '92vh',
            display: 'flex',
            flexDirection: 'column',
            background: 'var(--bg-surface)',
            maxWidth: '560px',
            margin: '0 auto',
            position: 'relative'
          }}
        >
        <div className="sheet-handle-bar" />

        {/* Modal Header */}
        <div className="bottom-sheet-header" style={{ padding: '14px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                background: 'var(--brand-gradient)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                boxShadow: 'var(--brand-glow)'
              }}
            >
              <Camera size={16} />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 800, margin: 0, letterSpacing: '-0.01em' }}>
                Publish Citizen News Report
              </h3>
              <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                Eyewitness Dispatch • Submitted for Bureau Desk Acceptance
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isPublishing}
            style={{
              background: 'rgba(0, 0, 0, 0.05)',
              border: 'none',
              borderRadius: '50%',
              width: '30px',
              height: '30px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--text-secondary)',
              cursor: 'pointer'
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Error Notification */}
        {error && (
          <div
            style={{
              margin: '12px 16px 0',
              padding: '10px 14px',
              borderRadius: '10px',
              background: '#fef2f2',
              border: '1px solid #fecaca',
              color: '#dc2626',
              fontSize: '12px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
          {/* ========================================================
              STEP 1: Real Media Upload & Content
             ======================================================== */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Media File Upload Area (Only ONE video or image) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>1. Real Media File (Upload 1 Video or 1 Photo)</span>
                    <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  {mediaFile && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#10b981', fontSize: '11px', fontWeight: 700 }}>
                      <Check size={12} />
                      <span>Attached</span>
                    </span>
                  )}
                </div>

                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="video/mp4,video/webm,video/quicktime,video/ogg,image/jpeg,image/png,image/webp"
                  style={{ display: 'none' }}
                />

                {!previewUrl ? (
                  <div
                    onClick={() => {
                      markTouched('media');
                      fileInputRef.current?.click();
                    }}
                    style={{
                      border:
                        touched.media && validationErrors.media
                          ? '2px dashed #ef4444'
                          : '2px dashed var(--border-subtle)',
                      borderRadius: '16px',
                      padding: '32px 16px',
                      textAlign: 'center',
                      background:
                        touched.media && validationErrors.media
                          ? 'rgba(239, 68, 68, 0.04)'
                          : 'var(--bg-surface-subtle)',
                      cursor: 'pointer',
                      transition: 'border-color 0.2s, background 0.2s',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px'
                    }}
                  >
                    <div
                      style={{
                        width: '52px',
                        height: '52px',
                        borderRadius: '50%',
                        background:
                          touched.media && validationErrors.media
                            ? 'rgba(239, 68, 68, 0.15)'
                            : 'rgba(255, 69, 0, 0.1)',
                        color:
                          touched.media && validationErrors.media
                            ? '#ef4444'
                            : 'var(--brand-primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: '4px',
                        transition: 'all 0.2s'
                      }}
                    >
                      <Upload size={24} />
                    </div>
                    <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-primary)' }}>
                      Choose Real Video or Photo
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--text-secondary)', maxWidth: '320px', lineHeight: 1.4 }}>
                      Direct camera clip or gallery upload • MP4, MOV, WEBM, JPG, PNG (Max 80MB)
                    </div>
                    <div
                      style={{
                        marginTop: '6px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 14px',
                        borderRadius: '999px',
                        background:
                          touched.media && validationErrors.media
                            ? '#ef4444'
                            : 'var(--brand-primary)',
                        color: '#ffffff',
                        fontSize: '12px',
                        fontWeight: 700,
                        transition: 'background 0.2s'
                      }}
                    >
                      <Camera size={14} />
                      <span>Select Media File</span>
                    </div>
                  </div>
                ) : (
                  /* Media Preview with Interactive Player */
                  <div
                    style={{
                      borderRadius: '16px',
                      overflow: 'hidden',
                      border: '1px solid var(--border-subtle)',
                      background: '#000000',
                      position: 'relative'
                    }}
                  >
                    {mediaType === 'video' ? (
                      <video
                        src={previewUrl}
                        controls
                        playsInline
                        muted={false}
                        onPlay={(e) => {
                          const vid = e.currentTarget;
                          vid.muted = false;
                          vid.volume = 1;
                        }}
                        onLoadedMetadata={(e) => {
                          const vid = e.target as HTMLVideoElement;
                          vid.muted = false;
                          vid.volume = 1;
                          const dur = Math.round(vid.duration);
                          if (dur) setVideoDuration(dur);
                        }}
                        style={{
                          width: '100%',
                          maxHeight: '260px',
                          display: 'block',
                          objectFit: 'contain'
                        }}
                      />
                    ) : (
                      <img
                        src={previewUrl}
                        alt="Preview"
                        style={{
                          width: '100%',
                          maxHeight: '260px',
                          display: 'block',
                          objectFit: 'contain'
                        }}
                      />
                    )}

                    {/* Media Info Bar & Remove Button */}
                    <div
                      style={{
                        padding: '10px 14px',
                        background: 'rgba(15, 23, 42, 0.95)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '12px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {mediaType === 'video' ? (
                          <>
                            <VideoIcon size={16} color="var(--brand-primary)" />
                            <span style={{ fontWeight: 700 }}>Real Video Clip</span>
                            <span style={{ color: 'rgba(255, 255, 255, 0.5)' }}>•</span>
                            <span style={{ color: 'rgba(255, 255, 255, 0.7)' }}>{videoDuration}s</span>
                          </>
                        ) : (
                          <>
                            <ImageIcon size={16} color="#3b82f6" />
                            <span style={{ fontWeight: 700 }}>Real Photo</span>
                          </>
                        )}
                        <span style={{ color: 'rgba(255, 255, 255, 0.5)' }}>•</span>
                        <span style={{ color: '#34d399', fontWeight: 600 }}>
                          {formatFileSize(mediaFile?.size)}
                        </span>
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          style={{
                            background: 'rgba(255, 255, 255, 0.15)',
                            border: 'none',
                            color: '#ffffff',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer'
                          }}
                        >
                          Change
                        </button>
                        <button
                          type="button"
                          onClick={handleRemoveMedia}
                          style={{
                            background: 'rgba(239, 68, 68, 0.2)',
                            border: 'none',
                            color: '#fca5a5',
                            padding: '4px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: 600,
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <Trash2 size={12} />
                          <span>Remove</span>
                        </button>
                      </div>
                    </div>
                    {formatNotice && (
                      <div
                        style={{
                          padding: '8px 12px',
                          background: 'rgba(245, 158, 11, 0.14)',
                          borderTop: '1px solid rgba(245, 158, 11, 0.35)',
                          color: '#fde68a',
                          fontSize: '11px',
                          lineHeight: 1.4
                        }}
                      >
                        {formatNotice}
                      </div>
                    )}
                  </div>
                )}

                {/* Inline Media Error */}
                {touched.media && validationErrors.media && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '6px',
                      color: '#dc2626',
                      fontSize: '11px',
                      marginTop: '6px',
                      fontWeight: 600
                    }}
                  >
                    <AlertCircle size={14} style={{ flexShrink: 0 }} />
                    <span>{validationErrors.media}</span>
                  </div>
                )}
              </div>

              {/* Headline */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>Report Headline</span>
                    <span style={{ color: '#ef4444' }}>*</span>
                    {touched.headline && !validationErrors.headline && headline.trim() && (
                      <span style={{ color: '#10b981', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px', marginLeft: '4px' }}>
                        <Check size={12} /> Valid
                      </span>
                    )}
                  </label>
                  <span
                    style={{
                      fontSize: '11px',
                      fontWeight: 700,
                      color:
                        headline.length === 0
                          ? 'var(--text-tertiary)'
                          : headline.length < 8
                          ? '#ef4444'
                          : headline.length > 105
                          ? '#f59e0b'
                          : '#10b981'
                    }}
                  >
                    {headline.length}/120
                  </span>
                </div>

                <div style={{ position: 'relative' }}>
                  <input
                    type="text"
                    placeholder="Clear, factual summary (e.g. Tree fallen on Grand Trunk Road blocking south lane)"
                    value={headline}
                    maxLength={120}
                    onBlur={() => markTouched('headline')}
                    onChange={(e) => {
                      setHeadline(e.target.value);
                      if (!touched.headline) markTouched('headline');
                    }}
                    style={{
                      width: '100%',
                      padding: '11px 36px 11px 12px',
                      borderRadius: '10px',
                      border:
                        touched.headline && validationErrors.headline
                          ? '1.5px solid #ef4444'
                          : touched.headline && headline.trim().length >= 8
                          ? '1.5px solid #10b981'
                          : '1px solid var(--border-subtle)',
                      boxShadow:
                        touched.headline && validationErrors.headline
                          ? '0 0 0 3px rgba(239, 68, 68, 0.12)'
                          : touched.headline && headline.trim().length >= 8
                          ? '0 0 0 3px rgba(16, 185, 129, 0.12)'
                          : 'none',
                      fontSize: '13px',
                      fontWeight: 600,
                      outline: 'none',
                      boxSizing: 'border-box',
                      transition: 'border-color 0.2s, box-shadow 0.2s'
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      pointerEvents: 'none',
                      display: 'flex',
                      alignItems: 'center'
                    }}
                  >
                    {touched.headline && validationErrors.headline && (
                      <AlertCircle size={16} color="#ef4444" />
                    )}
                    {touched.headline && !validationErrors.headline && headline.trim().length >= 8 && (
                      <CheckCircle2 size={16} color="#10b981" />
                    )}
                  </div>
                </div>

                {/* Inline Headline Error */}
                {touched.headline && validationErrors.headline && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      color: '#dc2626',
                      fontSize: '11px',
                      marginTop: '5px',
                      fontWeight: 600
                    }}
                  >
                    <AlertCircle size={13} style={{ flexShrink: 0 }} />
                    <span>{validationErrors.headline}</span>
                  </div>
                )}
              </div>

              {/* News Category */}
              <div>
                <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', display: 'block', marginBottom: '6px' }}>
                  News Category
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {CATEGORIES.map((cat) => {
                    const isSelected = category === cat.id;
                    return (
                      <button
                        type="button"
                        key={cat.id}
                        onClick={() => setCategory(cat.id)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: isSelected ? 'var(--brand-primary)' : 'var(--bg-surface-subtle)',
                          color: isSelected ? '#ffffff' : 'var(--text-secondary)',
                          border: isSelected ? 'none' : '1px solid var(--border-subtle)',
                          transition: 'all 0.15s'
                        }}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Reporting Location Hub (Strict Hyperlocal Isolation) */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <MapPin size={14} color="var(--brand-primary)" />
                    <span>Report Location / Town Hub</span>
                    <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <span style={{ fontSize: '11px', color: '#10b981', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '3px' }}>
                    <Check size={12} /> Strict Isolation
                  </span>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '8px' }}>
                  {PRESET_LOCATIONS.map((loc) => {
                    const isSelected =
                      (loc.neighborhood && postLocation.neighborhood === loc.neighborhood) ||
                      loc.placeName === postLocation.placeName;
                    return (
                      <button
                        type="button"
                        key={loc.placeName}
                        onClick={() => setPostLocation(loc)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '10px',
                          fontSize: '11px',
                          fontWeight: isSelected ? 800 : 600,
                          cursor: 'pointer',
                          background: isSelected ? '#fff7ed' : '#f8fafc',
                          color: isSelected ? 'var(--brand-primary)' : 'var(--text-secondary)',
                          border: isSelected ? '1.5px solid var(--brand-primary)' : '1px solid #e2e8f0',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'all 0.15s'
                        }}
                      >
                        <MapPin size={11} color={isSelected ? 'var(--brand-primary)' : '#94a3b8'} />
                        <span>{loc.neighborhood || loc.placeName}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Live Location Isolation Guarantee Notice */}
                <div
                  style={{
                    background: '#f0fdf4',
                    border: '1px solid #bbf7d0',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '11px',
                    color: '#166534',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    lineHeight: 1.4
                  }}
                >
                  <CheckCircle2 size={15} color="#16a34a" style={{ flexShrink: 0 }} />
                  <div>
                    Broadcasting exclusively to <strong>{postLocation.neighborhood || postLocation.placeName}</strong>. Viewers in Tiruvallur, Chennai, or other hubs will <em>not</em> see this post unless they switch to {postLocation.neighborhood}.
                  </div>
                </div>
              </div>

              {/* Detailed Description */}
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <span>Ground Dispatch & Details</span>
                    {caption.trim().length >= 10 && (
                      <span style={{ color: '#10b981', fontSize: '11px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px', marginLeft: '4px' }}>
                        <Check size={12} /> Detailed
                      </span>
                    )}
                  </label>
                  <span style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                    {caption.length} chars
                  </span>
                </div>

                <textarea
                  rows={3}
                  placeholder="What is happening? Provide exact context, affected routes, civic authorities responding, or citizen advice..."
                  value={caption}
                  onBlur={() => markTouched('caption')}
                  onChange={(e) => {
                    setCaption(e.target.value);
                    if (e.target.value.length > 0 && !touched.caption) markTouched('caption');
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border:
                      touched.caption && validationErrors.caption
                        ? '1.5px solid #ef4444'
                        : touched.caption && caption.trim().length >= 10
                        ? '1.5px solid #10b981'
                        : '1px solid var(--border-subtle)',
                    boxShadow:
                      touched.caption && validationErrors.caption
                        ? '0 0 0 3px rgba(239, 68, 68, 0.12)'
                        : 'none',
                    fontSize: '12px',
                    resize: 'none',
                    outline: 'none',
                    boxSizing: 'border-box',
                    fontFamily: 'inherit',
                    transition: 'border-color 0.2s, box-shadow 0.2s'
                  }}
                />

                {/* Inline Caption Error */}
                {touched.caption && validationErrors.caption && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      color: '#dc2626',
                      fontSize: '11px',
                      marginTop: '5px',
                      fontWeight: 600
                    }}
                  >
                    <AlertCircle size={13} style={{ flexShrink: 0 }} />
                    <span>{validationErrors.caption}</span>
                  </div>
                )}
              </div>

              {/* Admin Publishing Control Card */}
              {isAdmin && (
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(255, 69, 0, 0.08) 0%, rgba(234, 88, 12, 0.04) 100%)',
                    border: '1.5px solid rgba(255, 69, 0, 0.28)',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '10px',
                    marginTop: '4px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShieldCheck size={18} color="var(--brand-primary)" />
                    <div>
                      <div style={{ fontSize: '12px', fontWeight: 800, color: 'var(--text-primary)' }}>
                        Admin Publishing Controls
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-tertiary)' }}>
                        Logged in as Bureau Admin ({currentUser.displayName || currentUser.handle})
                      </div>
                    </div>
                  </div>

                  {/* Auto-Approve Toggle */}
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: autoApproveAsAdmin ? '#059669' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      background: autoApproveAsAdmin ? '#ecfdf5' : 'rgba(0,0,0,0.03)',
                      border: `1px solid ${autoApproveAsAdmin ? '#a7f3d0' : 'rgba(0,0,0,0.08)'}`,
                      padding: '9px 12px',
                      borderRadius: '8px',
                      transition: 'all 0.2s'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={autoApproveAsAdmin}
                      onChange={(e) => setAutoApproveAsAdmin(e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: '#10b981', cursor: 'pointer' }}
                    />
                    <span>⚡ Auto-Approve & Publish Immediately (Live on Spots & Feeds)</span>
                  </label>

                  {/* Breaking News Toggle */}
                  <label
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      fontSize: '12px',
                      fontWeight: 700,
                      color: isBreakingNews ? '#dc2626' : 'var(--text-secondary)',
                      cursor: 'pointer',
                      background: isBreakingNews ? '#fef2f2' : 'rgba(0,0,0,0.03)',
                      border: `1px solid ${isBreakingNews ? '#fecaca' : 'rgba(0,0,0,0.08)'}`,
                      padding: '9px 12px',
                      borderRadius: '8px',
                      transition: 'all 0.2s'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isBreakingNews}
                      onChange={(e) => setIsBreakingNews(e.target.checked)}
                      style={{ width: '16px', height: '16px', accentColor: '#ef4444', cursor: 'pointer' }}
                    />
                    <span>🚨 Mark as Urgent Breaking Dispatch</span>
                  </label>
                </div>
              )}

              {/* Submit Report Button */}
              <button
                type="button"
                className="btn-primary"
                onClick={handlePublish}
                disabled={isPublishing}
                style={{
                  padding: '14px',
                  width: '100%',
                  fontSize: '14px',
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 18px rgba(255, 69, 0, 0.4)',
                  marginTop: '8px'
                }}
              >
                {isPublishing ? (
                  <>
                    <RefreshCw size={16} className="spin" />
                    <span>{uploadStatus || 'Publishing report...'}</span>
                  </>
                ) : isAdmin && autoApproveAsAdmin ? (
                  <>
                    <CheckCircle2 size={16} />
                    <span>Publish & Go Live Immediately</span>
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    <span>Submit Citizen Report</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
