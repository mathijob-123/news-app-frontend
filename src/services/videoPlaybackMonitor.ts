import { API_BASE } from './apiConfig';

export type VideoSection = 'Reels' | 'News';

export type VideoErrorType =
  | 'network_failure'
  | 'decode_failure'
  | 'unsupported_format'
  | 'unavailable_or_deleted_media'
  | 'missing_media_url'
  | 'stall_or_timeout'
  | 'playback_promise_rejected';

export interface VideoPlaybackErrorReport {
  id: string;
  videoId: string;
  section: VideoSection;
  mediaUrl: string;
  errorType: VideoErrorType | string;
  errorMessage: string;
  userId?: string;
  ownerId?: string;
  ownerName?: string;
  ownerHandle?: string;
  headline?: string;
  timestamp: string;
  lastTimestamp?: string;
  occurrences: number;
  status: 'open' | 'resolved' | 'removed';
  resolvedBy?: string;
  resolvedAt?: string;
}

export interface ReportVideoErrorInput {
  videoId: string;
  section: VideoSection;
  mediaUrl: string;
  errorType: VideoErrorType;
  errorMessage: string;
  userId?: string;
  ownerId?: string;
  ownerName?: string;
  ownerHandle?: string;
  headline?: string;
}

const SESSION_FAILED_KEY = 'spotlight_session_failed_videos_v1';
const reportedKeys = new Set<string>();

interface StoredFailedEntry {
  id: string;
  section: VideoSection;
}

function readStoredFailedEntries(): StoredFailedEntry[] {
  try {
    const raw = sessionStorage.getItem(SESSION_FAILED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((x) => x && typeof x.id === 'string');
    }
  } catch {
    // Ignore storage errors
  }
  return [];
}

function writeStoredFailedEntries(entries: StoredFailedEntry[]): void {
  try {
    sessionStorage.setItem(SESSION_FAILED_KEY, JSON.stringify(entries.slice(-100)));
  } catch {
    // Ignore storage errors
  }
}

export function getSessionFailedVideoIds(section?: VideoSection): Set<string> {
  const entries = readStoredFailedEntries();
  return new Set(
    entries
      .filter((e) => !section || e.section === section)
      .map((e) => e.id)
  );
}

export function markSessionVideoFailed(videoId: string, section: VideoSection): void {
  if (!videoId) return;
  const existing = readStoredFailedEntries();
  if (!existing.some((e) => e.id === videoId && e.section === section)) {
    writeStoredFailedEntries([...existing, { id: videoId, section }]);
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('lp:video-playback-failed', { detail: { videoId, section } })
    );
  }
}

export function clearSessionFailedVideos(section?: VideoSection): void {
  if (!section) {
    try {
      sessionStorage.removeItem(SESSION_FAILED_KEY);
    } catch {}
    reportedKeys.clear();
  } else {
    const remaining = readStoredFailedEntries().filter((e) => e.section !== section);
    writeStoredFailedEntries(remaining);
    Array.from(reportedKeys).forEach((k) => {
      if (k.startsWith(`${section}:`)) {
        reportedKeys.delete(k);
      }
    });
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('lp:video-playback-failed-cleared', { detail: { section } })
    );
  }
}

export function classifyVideoFailure(
  videoEl: HTMLVideoElement | null,
  mediaUrl: string,
  promiseError?: any
): { shouldIgnore: boolean; errorType: VideoErrorType; errorMessage: string } {
  const cleanUrl = String(mediaUrl || '').trim();
  if (!cleanUrl) {
    return {
      shouldIgnore: false,
      errorType: 'missing_media_url',
      errorMessage: 'Media URL is empty or missing'
    };
  }

  if (promiseError) {
    const errName = String(promiseError?.name || '');
    if (errName === 'AbortError' || errName === 'NotAllowedError') {
      return {
        shouldIgnore: true,
        errorType: 'playback_promise_rejected',
        errorMessage: promiseError?.message || errName
      };
    }
    if (errName === 'NotSupportedError') {
      return {
        shouldIgnore: false,
        errorType: 'unsupported_format',
        errorMessage: promiseError?.message || 'Media source format not supported'
      };
    }
    return {
      shouldIgnore: false,
      errorType: 'playback_promise_rejected',
      errorMessage: promiseError?.message || errName || 'Video play() promise rejected'
    };
  }

  const mediaErr = videoEl?.error;
  if (mediaErr) {
    switch (mediaErr.code) {
      case 1: // MEDIA_ERR_ABORTED
        return {
          shouldIgnore: true,
          errorType: 'network_failure',
          errorMessage: 'Playback aborted'
        };
      case 2: // MEDIA_ERR_NETWORK
        return {
          shouldIgnore: false,
          errorType: 'network_failure',
          errorMessage: mediaErr.message || 'Network error while fetching video'
        };
      case 3: // MEDIA_ERR_DECODE
        return {
          shouldIgnore: false,
          errorType: 'decode_failure',
          errorMessage: mediaErr.message || 'Video decoding failed'
        };
      case 4: // MEDIA_ERR_SRC_NOT_SUPPORTED
      default: {
        const isMov = /\.mov(\?|$)/i.test(cleanUrl);
        return {
          shouldIgnore: false,
          errorType: isMov ? 'unsupported_format' : 'unavailable_or_deleted_media',
          errorMessage:
            mediaErr.message ||
            (isMov ? 'Unsupported video container/codec (.mov)' : 'Media unavailable, deleted, or 404')
        };
      }
    }
  }

  return {
    shouldIgnore: false,
    errorType: 'unavailable_or_deleted_media',
    errorMessage: 'Video element failed to load media'
  };
}

function resolveViewerUserId(explicitUserId?: string): string | undefined {
  if (explicitUserId && explicitUserId.trim()) return explicitUserId.trim();
  try {
    const raw = localStorage.getItem('spotlight_auth_user_v1');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.id) return String(parsed.id);
    }
  } catch {}
  return undefined;
}

/**
 * Marks a failed video to be skipped for the current session and silently reports
 * the technical error metadata to the Admin monitoring endpoint without showing UI errors.
 */
export function reportVideoPlaybackError(input: ReportVideoErrorInput): void {
  const { videoId, section } = input;
  if (!videoId) return;

  markSessionVideoFailed(videoId, section);

  const dedupeKey = `${section}:${videoId}`;
  if (reportedKeys.has(dedupeKey)) {
    return;
  }
  reportedKeys.add(dedupeKey);

  try {
    const token =
      typeof window !== 'undefined' ? localStorage.getItem('spotlight_auth_token_v1') : null;
    const payload = {
      videoId,
      section,
      mediaUrl: input.mediaUrl || '',
      errorType: input.errorType,
      errorMessage: input.errorMessage,
      userId: resolveViewerUserId(input.userId),
      ownerId: input.ownerId,
      ownerName: input.ownerName,
      ownerHandle: input.ownerHandle,
      headline: input.headline,
      timestamp: new Date().toISOString()
    };

    fetch(`${API_BASE}/video-errors/report`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token && !token.startsWith('local_') ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload),
      keepalive: true
    }).catch(() => {
      // Never expose reporting network errors to end users
    });
  } catch {
    // Silent swallow
  }
}
