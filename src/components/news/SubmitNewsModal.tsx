import React, { useState, useEffect } from 'react';
import {
  X,
  Image as ImageIcon,
  Video as VideoIcon,
  Send,
  AlertCircle,
  CheckCircle2,
  MapPin,
  Globe,
  FileText,
  Zap,
  Star
} from 'lucide-react';
import type { LocationCoordinates } from '../../types';
import type { ManagedNewsPost, NewsLocationItem } from '../../types/newsFeed';
import { NEWS_POST_CATEGORIES } from '../../types/newsFeed';
import { apiClient } from '../../services/apiClient';
import { newsFeedService } from '../../services/newsFeedService';

interface SubmitNewsModalProps {
  activeLocation?: LocationCoordinates;
  mode?: 'user' | 'creator' | 'admin';
  initialPost?: ManagedNewsPost | null;
  onClose: () => void;
  onSuccess: (post: ManagedNewsPost) => void;
  onOpenCreatorPortal?: () => void;
}

export const SubmitNewsModal: React.FC<SubmitNewsModalProps> = ({
  activeLocation,
  mode = 'user',
  initialPost,
  onClose,
  onSuccess,
  onOpenCreatorPortal
}) => {
  const defaultLoc =
    initialPost?.location ||
    activeLocation?.neighborhood ||
    activeLocation?.taluk ||
    activeLocation?.placeName ||
    'Ponneri';
  const defaultDist = initialPost?.district || activeLocation?.district || 'Thiruvallur';

  const [headline, setHeadline] = useState(initialPost?.headline || '');
  const [description, setDescription] = useState(initialPost?.description || '');
  const [thumbnail, setThumbnail] = useState(initialPost?.thumbnail || '');
  const [videoUrl, setVideoUrl] = useState(initialPost?.videoUrl || '');
  const [category, setCategory] = useState(initialPost?.category || 'Local News');
  const [location, setLocation] = useState(defaultLoc);
  const [district, setDistrict] = useState(defaultDist);
  const [stateName, setStateName] = useState(initialPost?.state || 'Tamil Nadu');
  const [language, setLanguage] = useState<'Tamil' | 'English'>(initialPost?.language || 'English');
  const [newsSource, setNewsSource] = useState(initialPost?.newsSource || '');
  const [isBreaking, setIsBreaking] = useState(Boolean(initialPost?.isBreaking));
  const [isFeatured, setIsFeatured] = useState(Boolean(initialPost?.isFeatured));

  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [hubLocations, setHubLocations] = useState<NewsLocationItem[]>([]);

  useEffect(() => {
    newsFeedService
      .getPublicLocations()
      .then((locs) => {
        if (Array.isArray(locs)) setHubLocations(locs);
      })
      .catch(() => {});
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingImage(true);
    try {
      const url = await apiClient.uploadFileToR2(file, file.name, 'thumbnails');
      setThumbnail(url);
    } catch (err: any) {
      setError(err?.message || 'Failed to upload thumbnail image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploadingVideo(true);
    setVideoProgress(5);
    try {
      const url = await apiClient.uploadFileToR2(file, file.name, 'videos', (pct) => {
        setVideoProgress(pct);
      });
      setVideoUrl(url);
    } catch (err: any) {
      setError(err?.message || 'Failed to upload news video.');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (headline.trim().length < 5) {
      setError('Please enter a news headline (minimum 5 characters).');
      return;
    }
    if (description.trim().length < 15) {
      setError('Please enter a detailed news description (minimum 15 characters).');
      return;
    }
    if (!thumbnail.trim()) {
      setError('Please upload a News Thumbnail / Image.');
      return;
    }
    if (!location.trim() || !district.trim()) {
      setError('Location and District are required.');
      return;
    }

    setSubmitting(true);
    try {
      let saved: ManagedNewsPost;
      if (mode === 'admin') {
        if (initialPost) {
          saved = await newsFeedService.adminUpdateNews(initialPost.id, {
            headline: headline.trim(),
            description: description.trim(),
            thumbnail: thumbnail.trim(),
            videoUrl: videoUrl.trim() || null,
            category,
            location: location.trim(),
            district: district.trim(),
            state: stateName.trim() || 'Tamil Nadu',
            language,
            newsSource: newsSource.trim() || null,
            isBreaking,
            isFeatured
          });
          setSuccessMsg('News post updated.');
        } else {
          saved = await newsFeedService.adminCreateNews({
            headline: headline.trim(),
            description: description.trim(),
            thumbnail: thumbnail.trim(),
            videoUrl: videoUrl.trim() || undefined,
            category,
            location: location.trim(),
            district: district.trim(),
            state: stateName.trim() || 'Tamil Nadu',
            language,
            newsSource: newsSource.trim() || undefined,
            isBreaking,
            isFeatured
          });
          setSuccessMsg('News published live as Spotlight360 Admin.');
        }
      } else if (initialPost) {
        saved = await newsFeedService.updateMyNews(
          initialPost.id,
          {
            headline: headline.trim(),
            description: description.trim(),
            thumbnail: thumbnail.trim(),
            videoUrl: videoUrl.trim() || null,
            category,
            location: location.trim(),
            district: district.trim(),
            state: stateName.trim() || 'Tamil Nadu',
            language,
            newsSource: newsSource.trim() || null
          },
          mode === 'creator'
        );
        setSuccessMsg('Updated news re-submitted to Admin review queue (Status: PENDING).');
      } else {
        saved = await newsFeedService.submitNews(
          {
            headline: headline.trim(),
            description: description.trim(),
            thumbnail: thumbnail.trim(),
            videoUrl: videoUrl.trim() || undefined,
            category,
            location: location.trim(),
            district: district.trim(),
            state: stateName.trim() || 'Tamil Nadu',
            language,
            newsSource: newsSource.trim() || undefined
          },
          mode === 'creator'
        );
        setSuccessMsg(
          'News submitted! It is set to PENDING and will appear publicly once approved by Admin.'
        );
      }

      setTimeout(() => {
        onSuccess(saved);
      }, 950);
    } catch (err: any) {
      setError(err?.message || 'Unable to submit news right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(16, 21, 46, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '12px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '92vh',
          background: '#FFFFFF',
          borderRadius: '18px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 20px 50px rgba(16, 21, 46, 0.28)'
        }}
      >
        {/* Header */}
        <div
          style={{
            background: '#10152E',
            color: '#FFFFFF',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
              {mode === 'admin'
                ? initialPost
                  ? 'Edit News Article (Admin)'
                  : 'Create & Publish Official News'
                : initialPost
                ? 'Edit News Submission'
                : 'Post Local News'}
            </h3>
            <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#CBD5E1' }}>
              {mode === 'admin'
                ? 'Publishes immediately as Spotlight360 Admin'
                : 'Reviewed by Spotlight360 Admin before going live'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '999px',
              border: 'none',
              background: 'rgba(255,255,255,0.14)',
              color: '#FFFFFF',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} style={{ padding: '16px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {mode === 'user' && onOpenCreatorPortal && !initialPost && (
            <div
              style={{
                background: '#FFF7ED',
                border: '1px solid #FED7AA',
                borderRadius: '10px',
                padding: '9px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '12px'
              }}
            >
              <span style={{ color: '#9A3412', fontWeight: 600 }}>
                Regular reporter or media channel? Register for a verified News Creator ID.
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCreatorPortal();
                }}
                style={{
                  background: '#F4510B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '5px 10px',
                  fontSize: '11px',
                  fontWeight: 800,
                  whiteSpace: 'nowrap',
                  cursor: 'pointer'
                }}
              >
                Creator Portal
              </button>
            </div>
          )}

          {error && (
            <div
              style={{
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                borderRadius: '10px',
                padding: '9px 12px',
                fontSize: '12px',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <AlertCircle size={15} />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div
              style={{
                background: '#ECFDF5',
                border: '1px solid #A7F3D0',
                color: '#065F46',
                borderRadius: '10px',
                padding: '10px 12px',
                fontSize: '12px',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <CheckCircle2 size={16} />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Language & Category */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
                <Globe size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                News Language *
              </label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value as 'Tamil' | 'English')}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid #D1D5DB',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#10152E'
                }}
              >
                <option value="English">English</option>
                <option value="Tamil">Tamil (தமிழ்)</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
                <FileText size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
                News Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                style={{
                  width: '100%',
                  padding: '9px 10px',
                  borderRadius: '10px',
                  border: '1px solid #D1D5DB',
                  fontSize: '13px',
                  fontWeight: 600,
                  color: '#10152E'
                }}
              >
                {NEWS_POST_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Headline */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
              News Headline *
            </label>
            <input
              type="text"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Enter Tamil or English news headline..."
              maxLength={220}
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #D1D5DB',
                fontSize: '13px',
                color: '#10152E',
                boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Description */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
              News Description *
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              placeholder="Write full local report details..."
              style={{
                width: '100%',
                padding: '10px 12px',
                borderRadius: '10px',
                border: '1px solid #D1D5DB',
                fontSize: '13px',
                color: '#10152E',
                resize: 'vertical',
                boxSizing: 'border-box'
              }}
            />
          </div>

          {/* Location, District, State */}
          {hubLocations.length > 0 && (
            <div>
              <span style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#4B5563', marginBottom: '5px' }}>
                Quick Select News Hub Location:
              </span>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                {hubLocations.map((hub) => {
                  const selected = location.trim().toLowerCase() === hub.name.trim().toLowerCase();
                  return (
                    <button
                      key={hub.id}
                      type="button"
                      onClick={() => {
                        setLocation(hub.name);
                        setDistrict(hub.district);
                        setStateName(hub.state);
                      }}
                      style={{
                        padding: '4px 9px',
                        borderRadius: '999px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer',
                        border: selected ? '1px solid #F4510B' : '1px solid #D1D5DB',
                        background: selected ? '#F4510B' : '#F5F5F7',
                        color: selected ? '#FFFFFF' : '#10152E'
                      }}
                    >
                      {hub.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
                <MapPin size={11} style={{ verticalAlign: 'middle', marginRight: '2px', color: '#F4510B' }} />
                Location *
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Ponneri"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
                District *
              </label>
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Thiruvallur"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
                State *
              </label>
              <input
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                placeholder="Tamil Nadu"
                style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
              />
            </div>
          </div>

          {/* Thumbnail Upload + Optional URL */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
              <ImageIcon size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              News Thumbnail / Image *
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <label
                style={{
                  background: '#F5F5F7',
                  border: '1px dashed #F4510B',
                  color: '#F4510B',
                  borderRadius: '10px',
                  padding: '8px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {uploadingImage ? 'Uploading...' : 'Upload Image'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  disabled={uploadingImage}
                  style={{ display: 'none' }}
                />
              </label>
              <input
                type="url"
                value={thumbnail}
                onChange={(e) => setThumbnail(e.target.value)}
                placeholder="Or paste image URL..."
                style={{ flex: 1, padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px' }}
              />
            </div>
            {thumbnail && (
              <img
                src={thumbnail}
                alt="Thumbnail preview"
                style={{ marginTop: '8px', width: '100%', maxHeight: '140px', objectFit: 'cover', borderRadius: '10px', border: '1px solid #E5E7EB' }}
              />
            )}
          </div>

          {/* Optional Video Upload */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
              <VideoIcon size={12} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
              News Video (Optional)
            </label>
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <label
                style={{
                  background: '#F5F5F7',
                  border: '1px solid #D1D5DB',
                  color: '#10152E',
                  borderRadius: '10px',
                  padding: '8px 12px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap'
                }}
              >
                {uploadingVideo ? `Uploading ${videoProgress}%` : 'Upload Video'}
                <input
                  type="file"
                  accept="video/*"
                  onChange={handleVideoUpload}
                  disabled={uploadingVideo}
                  style={{ display: 'none' }}
                />
              </label>
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="Optional video URL..."
                style={{ flex: 1, padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px' }}
              />
            </div>
          </div>

          {/* News Source (Optional) */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#10152E', marginBottom: '4px' }}>
              News Source (Optional)
            </label>
            <input
              type="text"
              value={newsSource}
              onChange={(e) => setNewsSource(e.target.value)}
              placeholder="e.g. Municipal Press Note, Eyewitness Report"
              style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
            />
          </div>

          {/* Admin-only Flags */}
          {mode === 'admin' && (
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', padding: '10px', background: '#F5F5F7', borderRadius: '10px' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#10152E', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isBreaking}
                  onChange={(e) => setIsBreaking(e.target.checked)}
                />
                <Zap size={14} color="#F4510B" />
                Mark as Breaking News
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#10152E', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                <Star size={14} color="#F59E0B" />
                Feature in Trending
              </label>
            </div>
          )}

          {/* Submit Footer */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', paddingTop: '6px' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 16px',
                borderRadius: '10px',
                border: '1px solid #D1D5DB',
                background: '#FFFFFF',
                color: '#10152E',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || uploadingImage || uploadingVideo}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 18px',
                borderRadius: '10px',
                border: 'none',
                background: '#F4510B',
                color: '#FFFFFF',
                fontSize: '13px',
                fontWeight: 800,
                cursor: submitting ? 'wait' : 'pointer',
                opacity: submitting || uploadingImage || uploadingVideo ? 0.7 : 1
              }}
            >
              <Send size={14} />
              <span>
                {submitting
                  ? 'Submitting...'
                  : mode === 'admin'
                  ? initialPost
                    ? 'Save Changes'
                    : 'Publish News'
                  : initialPost
                  ? 'Update & Resubmit'
                  : 'Submit News'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
