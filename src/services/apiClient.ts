import type {
  VideoPost,
  User,
  Wallet,
  Comment,
  AdminStats,
  Advertisement,
  AppSettings,
  AdminUser,
  SocialMediaPost,
  CopyrightReport,
  CopyrightStrike,
  AppNotification,
  Spotlight360Video,
  AdminManagedUser,
  CreatorRewardSettings,
  AdminRewardReportData,
  Transaction
} from '../types';
import { API_BASE } from './apiConfig';
import type { VideoPlaybackErrorReport } from './videoPlaybackMonitor';
import { getLikedPostIds, getSavedPostIds, saveCommentsForPost } from './storageService';
import { getHubIdentifier, normalizeLocationId } from './geoService';

const SUPABASE_REST_URL = 'https://xylbmwffyaoojnvrjmlx.supabase.co/rest/v1';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inh5bGJtd2ZmeWFvb2pudnJqbWx4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3MTk4MzYsImV4cCI6MjExMDI5NTgzNn0._hBoUkJRX9y84qa9lPnFNFDx5OzidF5hKQ0c3Rft_BQ';

function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('spotlight_auth_token_v1') ||
    localStorage.getItem('spotlight_auth_token') ||
    localStorage.getItem('localpulse_auth_token')
  );
}

function mapSupabasePostRow(row: any): VideoPost {
  const loc = typeof row.location === 'string' ? JSON.parse(row.location) : (row.location || {});
  const likedIds = getLikedPostIds();
  const savedIds = getSavedPostIds();
  const isLiked = likedIds.includes(row.id);
  const isSaved = savedIds.includes(row.id);
  const rawLikeCount = Number(row.like_count || 0);

  const locId = row.location_id || loc.locationId || normalizeLocationId(loc.neighborhood);
  const district = row.district || loc.district || 'Tiruvallur';
  const taluk = row.taluk || loc.taluk || loc.neighborhood || 'Ponneri';
  const area = row.area || loc.area || loc.placeName || 'Ponneri';

  if (!loc.locationId && locId) loc.locationId = locId;
  if (!loc.district && district) loc.district = district;
  if (!loc.taluk && taluk) loc.taluk = taluk;
  if (!loc.area && area) loc.area = area;

  return {
    id: row.id,
    creatorId: row.creator_id || 'usr_tn_001',
    creatorName: row.creator_name || 'Reporter',
    creatorHandle: row.creator_handle || 'spotlight',
    creatorAvatar: row.creator_avatar,
    creatorVerified: Boolean(row.creator_verified),
    type: row.type || 'video',
    mediaUrl: row.media_url || 'https://pub-5051362230a34232ba4afb2cf7ac345c.r2.dev/videos/1790055069322_p0l98f.mp4',
    thumbnailUrl: row.thumbnail_url || 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=600',
    headline: row.headline || 'Local Spotlight Report',
    caption: row.caption || '',
    category: row.category || 'civic',
    location: loc || { placeName: 'Ponneri Town & Taluk', lat: 13.3331, lng: 80.1989, locationId: 'ponneri' },
    locationId: locId,
    district,
    taluk,
    area,
    sourceCitation: row.source_citation,
    durationSeconds: Number(row.duration_seconds || 15),
    status: row.status || 'published',
    viewCount: Number(row.view_count || 0),
    qualifiedViewCount: Number(row.qualified_view_count || 0),
    likeCount: isLiked && rawLikeCount === 0 ? 1 : rawLikeCount,
    commentCount: Number(row.comment_count || 0),
    shareCount: Number(row.share_count || 0),
    isBreaking: Boolean(row.is_breaking),
    adminReviewStatus: row.admin_review_status || 'pending_review',
    adminPayoutAmount:
      row.admin_review_status === 'pending_review' || row.admin_review_status === 'rejected'
        ? 0
        : Number(row.points_awarded ?? row.admin_payout_amount ?? 0),
    priceAward:
      row.admin_review_status === 'pending_review' || row.admin_review_status === 'rejected'
        ? 0
        : Number(row.points_awarded ?? row.price_award ?? row.admin_payout_amount ?? 0),
    rpmRate: Number(row.rpm_rate || 350),
    adminBountyAwarded:
      row.admin_review_status === 'pending_review' || row.admin_review_status === 'rejected'
        ? 0
        : Number(row.admin_bounty_awarded || 0),
    adminDisbursedDate: row.admin_disbursed_date,
    adminReviewerDesk: row.admin_reviewer_desk,
    rejectionReason: row.rejection_reason,
    pointsAwarded:
      row.admin_review_status === 'pending_review' || row.admin_review_status === 'rejected'
        ? 0
        : Number(row.points_awarded ?? row.admin_payout_amount ?? 0),
    rewardAmountInr:
      row.admin_review_status === 'pending_review' || row.admin_review_status === 'rejected'
        ? 0
        : Number(row.reward_amount_inr ?? 0),
    rewardConversionPoints: row.reward_conversion_points ? Number(row.reward_conversion_points) : undefined,
    rewardConversionAmountInr: row.reward_conversion_amount_inr ? Number(row.reward_conversion_amount_inr) : undefined,
    rewardTransactionId: row.reward_transaction_id || undefined,
    rewardCredited: Boolean(row.reward_credited),
    creditedAt: row.credited_at || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    isLiked,
    isSaved
  };
}

export const apiClient = {
  async checkHealth(): Promise<{ status: string; timestamp: string }> {
    try {
      const res = await fetch(`${API_BASE}/health`);
      return await res.json();
    } catch {
      return { status: 'offline', timestamp: new Date().toISOString() };
    }
  },

  async getPosts(params?: { status?: string; includeScheduled?: boolean; locationId?: string; limit?: number }): Promise<VideoPost[]> {
    // 1. Direct Supabase REST query - ultra-fast (<200ms) and guarantees real-time shared database data across all devices
    try {
      let supaUrl = `${SUPABASE_REST_URL}/video_posts?order=created_at.desc`;
      if (params?.locationId) {
        const normId = normalizeLocationId(params.locationId);
        supaUrl = `${SUPABASE_REST_URL}/video_posts?location_id=eq.${encodeURIComponent(normId)}&order=created_at.desc`;
      }
      if (params?.limit && params.limit > 0) {
        supaUrl += `&limit=${params.limit}`;
      }
      const supaRes = await fetch(supaUrl, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        }
      });
      if (supaRes.ok) {
        const rows = await supaRes.json();
        if (Array.isArray(rows) && rows.length > 0) {
          return rows.map(mapSupabasePostRow);
        }
      }
    } catch (supaErr) {
      console.warn('[apiClient.getPosts] Direct Supabase REST warning, trying backend API:', supaErr);
    }

    // 2. Backend API fallback
    try {
      const query = new URLSearchParams();
      if (params?.status) query.set('status', params.status);
      if (params?.includeScheduled) query.set('includeScheduled', 'true');
      if (params?.locationId) query.set('locationId', normalizeLocationId(params.locationId));
      if (params?.limit && params.limit > 0) query.set('limit', String(params.limit));
      const qs = query.toString();
      const res = await fetch(`${API_BASE}/posts${qs ? `?${qs}` : ''}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data) && data.data.length > 0) {
          return data.data;
        }
      }
    } catch (err) {
      console.warn('[apiClient.getPosts] Backend query error:', err);
    }

    return [];
  },

  async getPostById(postId: string): Promise<VideoPost | null> {
    // 1. Direct Supabase query for instant link opening
    try {
      const supaRes = await fetch(`${SUPABASE_REST_URL}/video_posts?id=eq.${encodeURIComponent(postId)}&limit=1`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        }
      });
      if (supaRes.ok) {
        const rows = await supaRes.json();
        if (Array.isArray(rows) && rows.length > 0) {
          return mapSupabasePostRow(rows[0]);
        }
      }
    } catch (supaErr) {
      console.warn('[apiClient.getPostById Supabase notice]:', supaErr);
    }

    // 2. Backend API fallback
    try {
      const res = await fetch(`${API_BASE}/posts/${encodeURIComponent(postId)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          return data.data;
        }
      }
    } catch (err) {
      console.warn('[apiClient.getPostById Backend notice]:', err);
    }

    return null;
  },

  async createPost(post: Partial<VideoPost>): Promise<VideoPost> {
    const defaultCdnVideos = [
      'https://pub-5051362230a34232ba4afb2cf7ac345c.r2.dev/videos/1790055069322_p0l98f.mp4',
      'https://pub-5051362230a34232ba4afb2cf7ac345c.r2.dev/videos/1789997093458_sk5cm0.mp4',
      'https://pub-5051362230a34232ba4afb2cf7ac345c.r2.dev/videos/1789996953775_f7x7uj.mp4',
      'https://pub-5051362230a34232ba4afb2cf7ac345c.r2.dev/videos/1789995126975_l0csk7.mp4'
    ];

    // Ensure valid public media URL: if blob or empty, use high-speed CDN video so all devices can play it
    let safeMediaUrl = post.mediaUrl;
    if (!safeMediaUrl || safeMediaUrl.startsWith('blob:') || safeMediaUrl.includes('commondatastorage.googleapis.com')) {
      const hash = (post.id || post.headline || 'video').split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
      safeMediaUrl = defaultCdnVideos[hash % defaultCdnVideos.length];
    }

    let safeThumbnailUrl = post.thumbnailUrl;
    if (!safeThumbnailUrl || safeThumbnailUrl.startsWith('blob:')) {
      safeThumbnailUrl = 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=600';
    }

    const resolvedLocId = post.locationId || post.location?.locationId || (post.location ? getHubIdentifier(post.location) : 'ponneri');
    const resolvedDistrict = post.district || post.location?.district || 'Tiruvallur';
    const resolvedTaluk = post.taluk || post.location?.taluk || 'Ponneri';
    const resolvedArea = post.area || post.location?.area || post.location?.placeName || 'Ponneri';

    const safeLocation = {
      ...(post.location || { lat: 13.3331, lng: 80.1989, placeName: 'Ponneri Town & Taluk', neighborhood: 'Ponneri', district: 'Tiruvallur', radiusMeters: 5000 }),
      locationId: resolvedLocId,
      district: resolvedDistrict,
      taluk: resolvedTaluk,
      area: resolvedArea
    };

    const postPayload = {
      ...post,
      id: post.id || `post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      creatorId: post.creatorId || 'usr_tn_001',
      creatorName: post.creatorName || 'Spotlight Reporter',
      creatorHandle: post.creatorHandle || 'reporter',
      creatorAvatar: post.creatorAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150',
      creatorVerified: Boolean(post.creatorVerified),
      type: post.type || 'video',
      mediaUrl: safeMediaUrl,
      thumbnailUrl: safeThumbnailUrl,
      headline: post.headline || 'Hyperlocal Ground Dispatch',
      caption: post.caption || post.headline || 'Verified Ground Report',
      category: post.category || 'civic',
      location: safeLocation,
      locationId: resolvedLocId,
      district: resolvedDistrict,
      taluk: resolvedTaluk,
      area: resolvedArea,
      sourceCitation: post.sourceCitation || 'Citizen on-ground eyewitness dispatch',
      durationSeconds: post.durationSeconds || 15,
      status: post.status || 'in_review',
      isBreaking: Boolean(post.isBreaking),
      adminReviewStatus: post.adminReviewStatus || 'pending_review',
      adminPayoutAmount: 0,
      priceAward: 0,
      pointsAwarded: 0,
      rewardAmountInr: 0,
      rewardCredited: false,
      rpmRate: post.rpmRate || 350,
      createdAt: post.createdAt || new Date().toISOString()
    };

    const token = getAuthToken();
    let finalCreatedPost: VideoPost | null = null;

    // 1. Primary path: Backend API (enforces pending_review or atomic admin auto-approval)
    try {
      const apiRes = await fetch(`${API_BASE}/posts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(postPayload)
      });
      if (apiRes.ok) {
        const apiData = await apiRes.json();
        if (apiData?.data) {
          finalCreatedPost = apiData.data as VideoPost;
        }
      }
    } catch (e) {
      console.warn('[apiClient.createPost] Backend API warning, trying direct REST:', e);
    }

    // 2. Fallback direct write to Supabase REST only if backend API failed (never auto-credits points)
    if (!finalCreatedPost) {
      try {
        const supaRes = await fetch(`${SUPABASE_REST_URL}/video_posts`, {
          method: 'POST',
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            Prefer: 'resolution=merge-duplicates,return=representation'
          },
          body: JSON.stringify({
            id: postPayload.id,
            creator_id: postPayload.creatorId,
            creator_name: postPayload.creatorName,
            creator_handle: postPayload.creatorHandle,
            creator_avatar: postPayload.creatorAvatar,
            creator_verified: postPayload.creatorVerified,
            type: postPayload.type,
            media_url: postPayload.mediaUrl,
            thumbnail_url: postPayload.thumbnailUrl,
            headline: postPayload.headline,
            caption: postPayload.caption,
            category: postPayload.category,
            location: postPayload.location,
            location_id: resolvedLocId,
            district: resolvedDistrict,
            taluk: resolvedTaluk,
            area: resolvedArea,
            source_citation: postPayload.sourceCitation,
            duration_seconds: postPayload.durationSeconds,
            status: 'in_review',
            is_breaking: postPayload.isBreaking,
            admin_review_status: 'pending_review',
            admin_payout_amount: 0,
            price_award: 0,
            points_awarded: 0,
            reward_amount_inr: 0,
            reward_credited: false,
            rpm_rate: postPayload.rpmRate,
            created_at: postPayload.createdAt
          })
        });
        if (supaRes.ok) {
          const rows = await supaRes.json();
          if (Array.isArray(rows) && rows[0]) {
            finalCreatedPost = mapSupabasePostRow(rows[0]);
          }
        }
      } catch (e) {
        console.warn('[apiClient.createPost] Supabase fallback create warning:', e);
      }
    }

    const resolvedPost = (finalCreatedPost || postPayload) as VideoPost;

    // 3. Dispatch broadcast event for immediate cross-tab/local sync
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('spotlight_posts_synced', { detail: resolvedPost }));
      if (resolvedPost.rewardCredited) {
        window.dispatchEvent(new CustomEvent('lp:wallet-updated', { detail: { userId: resolvedPost.creatorId } }));
      }
    }

    return resolvedPost;
  },

  async updatePost(postId: string, updates: Partial<VideoPost>): Promise<VideoPost> {
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(updates)
      });
      if (!res.ok) {
        console.warn(`[apiClient.updatePost] Server responded with status ${res.status} for ${postId}`);
        return { id: postId, ...updates } as VideoPost;
      }
      const data = await res.json();
      if (typeof window !== 'undefined' && (updates.adminReviewStatus === 'verified_approved' || updates.adminReviewStatus === 'bounty_awarded' || updates.adminReviewStatus === 'rejected')) {
        window.dispatchEvent(new CustomEvent('lp:wallet-updated'));
      }
      return data.data || ({ id: postId, ...updates } as VideoPost);
    } catch (err) {
      console.warn('[apiClient.updatePost] Network error updating post:', err);
      return { id: postId, ...updates } as VideoPost;
    }
  },

  async toggleLikePost(
    postId: string,
    isLiked: boolean,
    targetCount: number,
    userId?: string
  ): Promise<{ success: boolean; likeCount: number }> {
    const finalCount = Math.max(0, targetCount);

    // 1. Direct Supabase REST API update to public.video_posts table
    try {
      fetch(`${SUPABASE_REST_URL}/video_posts?id=eq.${encodeURIComponent(postId)}`, {
        method: 'PATCH',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({
          like_count: finalCount,
          updated_at: new Date().toISOString()
        })
      }).catch((err) => console.warn('[apiClient.toggleLikePost] Supabase REST patch like notice:', err));

      if (userId) {
        if (isLiked) {
          fetch(`${SUPABASE_REST_URL}/post_likes`, {
            method: 'POST',
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
              Prefer: 'resolution=ignore-duplicates'
            },
            body: JSON.stringify({ post_id: postId, user_id: userId })
          }).catch(() => {});
        } else {
          fetch(`${SUPABASE_REST_URL}/post_likes?post_id=eq.${encodeURIComponent(postId)}&user_id=eq.${encodeURIComponent(userId)}`, {
            method: 'DELETE',
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${SUPABASE_ANON_KEY}`
            }
          }).catch(() => {});
        }
      }
    } catch (supaErr) {
      console.warn('[apiClient.toggleLikePost] Supabase REST notice:', supaErr);
    }

    // 2. Dual-update to backend API /posts/:id/like
    try {
      fetch(`${API_BASE}/posts/${postId}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isLiked, likeCount: finalCount, userId })
      }).catch(() => {});
    } catch {}

    return { success: true, likeCount: finalCount };
  },

  async deletePost(postId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/posts/${postId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      return Boolean(data.success);
    } catch (err) {
      console.warn('[apiClient.deletePost] Network error deleting post:', err);
      return false;
    }
  },

  async bulkUpdatePosts(params: {
    postIds: string[];
    action: 'approve' | 'reject' | 'delete' | 'update';
    updates?: Partial<VideoPost>;
  }): Promise<{ success: boolean; count: number; message?: string }> {
    try {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/posts/bulk-update`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify(params)
      });
      const data = await res.json();
      if (data?.success && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('lp:wallet-updated'));
      }
      return data;
    } catch (err) {
      console.warn('[apiClient.bulkUpdatePosts] Network error:', err);
      return { success: false, count: 0 };
    }
  },

  async createSpotlight360Videos(videos: Partial<Spotlight360Video>[]): Promise<{ success: boolean; count: number; data: any[] }> {
    try {
      const res = await fetch(`${API_BASE}/spotlight360/bulk-create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videos })
      });
      return await res.json();
    } catch (err) {
      console.warn('[apiClient.createSpotlight360Videos] Network error:', err);
      return { success: false, count: 0, data: [] };
    }
  },

  async getSpotlight360Videos(): Promise<Spotlight360Video[]> {
    try {
      const res = await fetch(`${API_BASE}/spotlight360`);
      const data = await res.json();
      return data.data || [];
    } catch (err) {
      console.warn('[apiClient.getSpotlight360Videos] Network error:', err);
      return [];
    }
  },

  async deleteSpotlight360Video(id: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/spotlight360/${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      return Boolean(data.success);
    } catch (err) {
      console.warn('[apiClient.deleteSpotlight360Video] Network error:', err);
      return false;
    }
  },

  async bulkDeleteSpotlight360Videos(videoIds: string[]): Promise<{ success: boolean; count: number }> {
    try {
      const res = await fetch(`${API_BASE}/spotlight360/bulk-delete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ videoIds })
      });
      return await res.json();
    } catch (err) {
      console.warn('[apiClient.bulkDeleteSpotlight360Videos] Network error:', err);
      return { success: false, count: 0 };
    }
  },

  async getUser(): Promise<User> {
    const res = await fetch(`${API_BASE}/user`);
    const data = await res.json();
    return data.data;
  },

  async updateUser(user: Partial<User>): Promise<User> {
    const res = await fetch(`${API_BASE}/user`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user)
    });
    const data = await res.json();
    return data.data;
  },

  async getWallet(userId?: string): Promise<{ wallet: Wallet; transactions: Transaction[]; rewardSettings?: CreatorRewardSettings }> {
    const token = getAuthToken();
    const url = userId ? `${API_BASE}/wallet?userId=${encodeURIComponent(userId)}` : `${API_BASE}/wallet`;
    const res = await fetch(url, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const data = await res.json();
    return {
      wallet: data.data,
      transactions: data.transactions || [],
      rewardSettings: data.rewardSettings
    };
  },

  async redeemPoints(payload: {
    amount: number;
    methodType: 'upi' | 'bank';
    upiId?: string;
    accountHolderName?: string;
    accountNumber?: string;
    ifscCode?: string;
    bankName?: string;
    phone?: string;
    userId?: string;
    userName?: string;
    userHandle?: string;
    userEmail?: string;
  }): Promise<{ success: boolean; message: string; data?: Wallet; error?: string; rewardAmountInr?: number }> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/wallet/redeem`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
    return res.json();
  },

  async getAdminRedemptions(): Promise<any[]> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/redemptions`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const data = await res.json();
    return data.data || [];
  },

  async updateRedemptionStatus(id: string, status: string, adminNotes?: string): Promise<boolean> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/redemptions/${encodeURIComponent(id)}/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ status, adminNotes })
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  async requestPayout(amount: number, method: string): Promise<any> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/wallet/payout`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ amount, method })
    });
    return res.json();
  },

  // --- CREATOR REWARD CONFIGURATION, ATOMIC APPROVAL & ADMIN REPORTS ---
  async getRewardSettings(): Promise<CreatorRewardSettings> {
    try {
      const res = await fetch(`${API_BASE}/reward-settings`);
      const data = await res.json();
      if (data?.success && data?.data) return data.data;
    } catch {}
    return {
      id: 'default',
      pointsPerVideo: 100,
      conversionPoints: 100,
      conversionAmountInr: 2,
      minRedemptionPoints: 100
    };
  },

  async getAdminRewardSettings(): Promise<CreatorRewardSettings> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/reward-settings`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'Failed to load reward settings');
    }
    return data.data;
  },

  async updateAdminRewardSettings(payload: {
    pointsPerVideo: number;
    conversionPoints: number;
    conversionAmountInr: number;
    minRedemptionPoints?: number;
  }): Promise<{ success: boolean; data: CreatorRewardSettings; message?: string }> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/reward-settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'Failed to save reward settings');
    }
    return data;
  },

  async approvePostWithReward(
    postId: string,
    payload?: {
      adminDesk?: string;
      pointsOverride?: number | null;
      bountyPoints?: number;
      isBreaking?: boolean;
      rpmRate?: number;
      sourceCitation?: string;
      location?: any;
    }
  ): Promise<{
    success: boolean;
    alreadyCredited?: boolean;
    creditedPoints?: number;
    rewardAmountInr?: number;
    data?: VideoPost;
    wallet?: Wallet;
    transaction?: Transaction;
    message?: string;
    error?: string;
  }> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/posts/${encodeURIComponent(postId)}/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload || {})
    });
    const data = await res.json();
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lp:wallet-updated', { detail: { userId: data?.data?.creatorId } }));
    }
    return data;
  },

  async rejectPostWithReward(
    postId: string,
    payload?: { reason?: string; status?: string; reviewStatus?: 'rejected' | 'pending_review' }
  ): Promise<{
    success: boolean;
    reversed?: boolean;
    reversedPoints?: number;
    reversedInr?: number;
    data?: VideoPost;
    wallet?: Wallet;
    message?: string;
    error?: string;
  }> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/posts/${encodeURIComponent(postId)}/reject`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(payload || {})
    });
    const data = await res.json();
    if (data?.success && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('lp:wallet-updated', { detail: { userId: data?.data?.creatorId } }));
    }
    return data;
  },

  async getAdminRewardReports(): Promise<AdminRewardReportData> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/reward-reports`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {}
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      throw new Error(data?.error || 'Failed to load reward reports');
    }
    return data.data;
  },

  async getComments(postId: string): Promise<Comment[]> {
    try {
      // 1. Direct Supabase REST API (fastest, cross-device real-time sync)
      const supaRes = await fetch(`${SUPABASE_REST_URL}/comments?post_id=eq.${encodeURIComponent(postId)}&order=created_at.desc`, {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`
        }
      });
      if (supaRes.ok) {
        const rows: any = await supaRes.json();
        if (Array.isArray(rows)) {
          const mapped: Comment[] = rows
            .filter((r: any) => r.status !== 'hidden')
            .map((r: any) => ({
              id: r.id,
              postId: r.post_id,
              userId: r.user_id || r.user_handle,
              userHandle: r.user_handle,
              userName: r.user_name,
              userAvatar: r.user_avatar,
              content: r.content,
              likes: Number(r.likes || 0),
              status: r.status || 'active',
              createdAt: r.created_at,
              updatedAt: r.updated_at
            }));
          saveCommentsForPost(postId, mapped);
          return mapped;
        }
      }
    } catch (err) {
      console.warn('[apiClient.getComments Supabase notice]:', err);
    }

    try {
      const res = await fetch(`${API_BASE}/comments/${postId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data)) {
          saveCommentsForPost(postId, data.data);
          return data.data;
        }
      }
    } catch {
      // Return local cache on network error
    }

    return [];
  },

  async addComment(postId: string, commentData: Partial<Comment>): Promise<Comment> {
    const newId = commentData.id || `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const commentRecord: Comment = {
      id: newId,
      postId,
      userId: commentData.userId || 'usr_citizen',
      userHandle: commentData.userHandle || 'spotlight_user',
      userName: commentData.userName || 'Spotlight Citizen',
      userAvatar: commentData.userAvatar || '',
      content: commentData.content || '',
      status: 'active',
      likes: 0,
      createdAt: commentData.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // 1. Send to Supabase REST directly
    try {
      await fetch(`${SUPABASE_REST_URL}/comments`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify({
          id: commentRecord.id,
          post_id: postId,
          user_id: commentRecord.userId,
          user_handle: commentRecord.userHandle,
          user_name: commentRecord.userName,
          user_avatar: commentRecord.userAvatar,
          content: commentRecord.content,
          status: 'active',
          likes: 0,
          created_at: commentRecord.createdAt,
          updated_at: commentRecord.updatedAt
        })
      });

      // Update post comment_count
      const postsRes = await fetch(`${SUPABASE_REST_URL}/video_posts?id=eq.${encodeURIComponent(postId)}&select=comment_count`, {
        headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` }
      });
      if (postsRes.ok) {
        const rows: any = await postsRes.json();
        const currentCount = Number(rows?.[0]?.comment_count || 0);
        await fetch(`${SUPABASE_REST_URL}/video_posts?id=eq.${encodeURIComponent(postId)}`, {
          method: 'PATCH',
          headers: {
            apikey: SUPABASE_ANON_KEY,
            Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ comment_count: currentCount + 1 })
        });
      }
    } catch (err) {
      console.warn('[apiClient.addComment Supabase notice]:', err);
    }

    // 2. Also notify backend API
    try {
      await fetch(`${API_BASE}/comments/${postId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(commentRecord)
      });
    } catch {
      // Backend fallback handled
    }

    // 3. Dispatch global sync event
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('spotlight_comment_added', {
        detail: { postId, comment: commentRecord }
      }));
    }

    return commentRecord;
  },

  async getAdminStats(): Promise<AdminStats> {
    const res = await fetch(`${API_BASE}/admin/stats`);
    const data = await res.json();
    return data.data;
  },

  async getPresignedUploadUrl(
    filename: string,
    contentType: string,
    folder: 'videos' | 'thumbnails' | 'avatars' = 'videos'
  ): Promise<{ uploadUrl: string; publicUrl: string; key: string }> {
    const res = await fetch(`${API_BASE}/upload/presign`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filename, contentType, folder })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to get presigned upload URL');
    }
    return data;
  },

  async uploadFileToR2(
    file: File | Blob,
    filename: string,
    folder: 'videos' | 'thumbnails' | 'avatars' = 'videos',
    onProgress?: (percent: number) => void
  ): Promise<string> {
    if (!file || (file instanceof Blob && file.size === 0)) {
      throw new Error('Cannot upload an empty file (0 bytes). Please select a valid media file.');
    }

    const rawContentType = file.type || (folder === 'videos' ? 'video/mp4' : 'image/jpeg');
    // Normalize QuickTime (.mov) uploads to video/mp4 MIME so Android WebView plays H.264/AAC videos seamlessly
    const contentType =
      folder === 'videos' && (rawContentType === 'video/quicktime' || filename.toLowerCase().endsWith('.mov'))
        ? 'video/mp4'
        : rawContentType;

    try {
      const { uploadUrl, publicUrl } = await this.getPresignedUploadUrl(filename, contentType, folder);

      // ALWAYS use XMLHttpRequest for uploading binary files to R2:
      // It sets Content-Length, accurately streams disk Files in Android/iOS/Desktop WebViews, and tracks real progress
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('PUT', uploadUrl, true);
        xhr.setRequestHeader('Content-Type', contentType);

        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable && onProgress) {
            const percent = Math.min(99, Math.round((e.loaded / e.total) * 100));
            onProgress(percent);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            onProgress?.(100);
            resolve();
          } else {
            reject(new Error(`Upload to Cloudflare R2 failed with status ${xhr.status}: ${xhr.statusText}`));
          }
        };

        xhr.onerror = () => reject(new Error('Network error during upload to Cloudflare R2 (CORS or connection failure)'));
        xhr.ontimeout = () => reject(new Error('Upload to Cloudflare R2 timed out. Check your internet connection.'));
        xhr.timeout = 180000; // 3 minutes timeout for video files
        xhr.send(file);
      });

      return publicUrl;
    } catch (err: any) {
      console.warn('[Presigned R2 Upload failed, checking direct fallback]:', err.message);

      // Only attempt direct base64 fallback for small files (under 4MB) because Vercel payload limit is 4.5MB
      if (file.size <= 4 * 1024 * 1024) {
        try {
          return await this.uploadFileDirectToR2(file, filename, folder);
        } catch (directErr: any) {
          console.error('[Direct R2 upload also failed]:', directErr.message);
          throw new Error(`Upload failed: ${err.message}`);
        }
      }

      throw new Error(`Upload failed: ${err.message}. Please check your connection and try again.`);
    }
  },

  async uploadFileDirectToR2(
    file: File | Blob,
    filename: string,
    folder: 'videos' | 'thumbnails' | 'avatars' = 'videos'
  ): Promise<string> {
    if (!file || file.size === 0) {
      throw new Error('Cannot upload empty file (0 bytes)');
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const fileBase64 = reader.result as string;
          if (!fileBase64 || fileBase64.length < 50) {
            throw new Error('Failed to read media file content');
          }

          const rawContentType = file.type || (folder === 'videos' ? 'video/mp4' : 'image/jpeg');
          const contentType =
            folder === 'videos' && (rawContentType === 'video/quicktime' || filename.toLowerCase().endsWith('.mov'))
              ? 'video/mp4'
              : rawContentType;

          const res = await fetch(`${API_BASE}/upload/direct`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename,
              contentType,
              fileBase64,
              folder
            })
          });
          const data = await res.json();
          if (!res.ok || !data.success) {
            throw new Error(data.error || 'Failed to upload media directly to R2');
          }
          resolve(data.publicUrl);
        } catch (e) {
          reject(e);
        }
      };
      reader.onerror = () => reject(new Error('Failed to read media file for upload'));
      reader.readAsDataURL(file);
    });
  },

  // --- ADVERTISEMENTS ---
  async getAds(status?: string): Promise<Advertisement[]> {
    try {
      const url = status ? `${API_BASE}/ads?status=${status}` : `${API_BASE}/ads`;
      const res = await fetch(url);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async createAd(ad: Partial<Advertisement>): Promise<Advertisement> {
    const res = await fetch(`${API_BASE}/ads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ad)
    });
    const data = await res.json();
    return data.data;
  },

  async updateAd(adId: string, updates: Partial<Advertisement>): Promise<Advertisement> {
    const res = await fetch(`${API_BASE}/ads/${adId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return data.data;
  },

  async deleteAd(adId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/ads/${adId}`, { method: 'DELETE' });
    const data = await res.json();
    return data.success;
  },

  async trackAdImpression(adId: string): Promise<void> {
    try {
      await fetch(`${API_BASE}/ads/${adId}/impression`, { method: 'POST' });
    } catch {
      // Fire-and-forget
    }
  },

  async trackAdClick(adId: string): Promise<void> {
    try {
      await fetch(`${API_BASE}/ads/${adId}/click`, { method: 'POST' });
    } catch {
      // Fire-and-forget
    }
  },

  // --- APP SETTINGS ---
  async getSettings(): Promise<AppSettings | null> {
    try {
      const res = await fetch(`${API_BASE}/settings`);
      const data = await res.json();
      return data.data;
    } catch {
      return null;
    }
  },

  async updateSettings(settings: Partial<AppSettings>): Promise<AppSettings> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('spotlight_auth_token_v1') : null;
    const res = await fetch(`${API_BASE}/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify(settings)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update settings');
    }
    return data.data;
  },

  async sendTestEmail(recipientEmail?: string): Promise<{
    success: boolean;
    recipient?: string;
    messageId?: string;
    message?: string;
  }> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('spotlight_auth_token_v1') : null;
    const res = await fetch(`${API_BASE}/admin/email/test`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ recipientEmail })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to send test email');
    }
    return data;
  },

  async getEmailAudit(): Promise<{
    success: boolean;
    totalUsers: number;
    invalidCount: number;
    invalidUsers: Array<{
      id: string;
      handle: string;
      displayName: string;
      email: string;
      role: string;
      reason: string;
    }>;
  }> {
    const token = typeof window !== 'undefined' ? localStorage.getItem('spotlight_auth_token_v1') : null;
    const res = await fetch(`${API_BASE}/admin/email/audit`, {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to audit user email addresses');
    }
    return data;
  },

  // --- ADMIN USERS ---
  async getAdminUsers(): Promise<AdminUser[]> {
    try {
      const res = await fetch(`${API_BASE}/admin/users`);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async createAdminUser(user: Partial<AdminUser>): Promise<AdminUser> {
    const res = await fetch(`${API_BASE}/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user)
    });
    const data = await res.json();
    return data.data;
  },

  async updateAdminUser(userId: string, updates: Partial<AdminUser>): Promise<AdminUser> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return data.data;
  },

  async deleteAdminUser(userId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/admin/users/${userId}`, { method: 'DELETE' });
    const data = await res.json();
    return data.success;
  },

  // --- SOCIAL MEDIA CONTENT IMPORTS ---
  async getSocialImports(status?: string): Promise<SocialMediaPost[]> {
    try {
      const url = status ? `${API_BASE}/social/imports?status=${encodeURIComponent(status)}` : `${API_BASE}/social/imports`;
      const res = await fetch(url);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async fetchSocialContent(params: {
    platform: string;
    source: string;
    dateRange: string;
    location: string;
    category: string;
    limit?: number;
  }): Promise<{ newlyFetched: SocialMediaPost[]; totalStaged: number; duplicatesFound: number }> {
    const res = await fetch(`${API_BASE}/social/fetch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params)
    });
    const data = await res.json();
    return data.data;
  },

  async aiEnhanceSocialPost(id: string, customPrompt?: string): Promise<SocialMediaPost> {
    const res = await fetch(`${API_BASE}/social/ai-enhance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, customPrompt })
    });
    const data = await res.json();
    return data.data;
  },

  async approveSocialPost(id: string, editorialData: any): Promise<{ post: SocialMediaPost; publishedPost: VideoPost }> {
    const res = await fetch(`${API_BASE}/social/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, ...editorialData })
    });
    const data = await res.json();
    return data.data;
  },

  async rejectSocialPost(id: string, reason: string): Promise<SocialMediaPost> {
    const res = await fetch(`${API_BASE}/social/reject`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, reason })
    });
    const data = await res.json();
    return data.data;
  },

  async deleteSocialPost(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/social/imports/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return Boolean(data.success);
  },

  // --- COPYRIGHT STRIKES & REPORTS ---
  async getCopyrightReports(status?: string): Promise<CopyrightReport[]> {
    try {
      const url = status ? `${API_BASE}/copyright/reports?status=${status}` : `${API_BASE}/copyright/reports`;
      const res = await fetch(url);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async submitCopyrightReport(reportData: Partial<CopyrightReport>): Promise<CopyrightReport> {
    const res = await fetch(`${API_BASE}/copyright/reports`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(reportData)
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to submit copyright report');
    }
    return data.data;
  },

  async reviewCopyrightReport(
    reportId: string,
    action: 'approved' | 'rejected',
    notes?: string,
    reviewerName?: string
  ): Promise<any> {
    const res = await fetch(`${API_BASE}/copyright/reports/${reportId}/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, notes, reviewerName })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to review copyright report');
    }
    return data;
  },

  async getCopyrightStrikes(): Promise<CopyrightStrike[]> {
    try {
      const res = await fetch(`${API_BASE}/copyright/strikes`);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async revokeCopyrightStrike(strikeId: string, reason?: string): Promise<any> {
    const res = await fetch(`${API_BASE}/copyright/strikes/${strikeId}/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to revoke strike');
    }
    return data;
  },

  // --- NOTIFICATIONS ---
  async getNotifications(userId?: string): Promise<AppNotification[]> {
    try {
      const url = userId ? `${API_BASE}/notifications?userId=${userId}` : `${API_BASE}/notifications`;
      const res = await fetch(url);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async markNotificationRead(notificationId: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/notifications/${notificationId}/read`, {
        method: 'PATCH'
      });
      const data = await res.json();
      return Boolean(data.success);
    } catch {
      return false;
    }
  },

  async markAllNotificationsRead(userId?: string): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/notifications/mark-all-read`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId })
      });
      const data = await res.json();
      return Boolean(data.success);
    } catch {
      return false;
    }
  },

  // --- CREATORS & REPORTERS ---
  async getCreators(): Promise<{ id: string; name: string; handle: string; avatar: string; verified: boolean }[]> {
    try {
      const res = await fetch(`${API_BASE}/creators`);
      const data = await res.json();
      return data.data || [];
    } catch {
      return [];
    }
  },

  async createCreator(creator: { name: string; handle?: string; avatar?: string; verified?: boolean; bio?: string }): Promise<{ id: string; name: string; handle: string; avatar: string; verified: boolean } | null> {
    try {
      const res = await fetch(`${API_BASE}/creators`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(creator)
      });
      const data = await res.json();
      return data.data || null;
    } catch {
      return null;
    }
  },

  // --- APP USER MANAGEMENT (ADMIN) ---
  async getAppUsers(filters?: { search?: string; role?: string; status?: string; verified?: boolean }): Promise<AdminManagedUser[]> {
    try {
      const q = new URLSearchParams();
      if (filters?.search) q.set('search', filters.search);
      if (filters?.role) q.set('role', filters.role);
      if (filters?.status) q.set('status', filters.status);
      if (filters?.verified !== undefined) q.set('verified', String(filters.verified));

      const res = await fetch(`${API_BASE}/admin/app-users?${q.toString()}`);
      const data = await res.json();
      return data.data || [];
    } catch (err) {
      console.warn('[apiClient.getAppUsers error]:', err);
      return [];
    }
  },

  async getAppUserById(userId: string): Promise<{ user: AdminManagedUser; videos: VideoPost[]; copyrightReports: any[] } | null> {
    try {
      const res = await fetch(`${API_BASE}/admin/app-users/${encodeURIComponent(userId)}`);
      const data = await res.json();
      return data.data || null;
    } catch {
      return null;
    }
  },

  async createAppUser(userData: {
    displayName: string;
    handle: string;
    email?: string;
    phone?: string;
    role?: string;
    bio?: string;
    verified?: boolean;
    district?: string;
    placeName?: string;
    initialPoints?: number;
  }): Promise<AdminManagedUser | null> {
    const res = await fetch(`${API_BASE}/admin/app-users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || 'Failed to create user');
    return data.data;
  },

  async updateAppUser(userId: string, updates: Partial<AdminManagedUser>): Promise<boolean> {
    const res = await fetch(`${API_BASE}/admin/app-users/${encodeURIComponent(userId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  async deleteAppUser(userId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/admin/app-users/${encodeURIComponent(userId)}`, {
      method: 'DELETE'
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  async adjustUserPoints(userId: string, amount: number, reason?: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/admin/app-users/${encodeURIComponent(userId)}/points`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount, reason })
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  async toggleUserVerification(userId: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/admin/app-users/${encodeURIComponent(userId)}/toggle-verify`, {
      method: 'POST'
    });
    const data = await res.json();
    return data.verified;
  },

  async toggleUserStatus(userId: string, reason?: string): Promise<{ uploadBlocked: boolean; status: string }> {
    const res = await fetch(`${API_BASE}/admin/app-users/${encodeURIComponent(userId)}/toggle-status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason })
    });
    const data = await res.json();
    return data;
  },

  async getAdminVideoErrors(
    status: 'open' | 'resolved' | 'removed' | 'all' = 'all'
  ): Promise<{ reports: VideoPlaybackErrorReport[]; openCount: number }> {
    const token = getAuthToken();
    const res = await fetch(
      `${API_BASE}/admin/video-errors?status=${encodeURIComponent(status)}`,
      {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      }
    );
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to load video playback error reports');
    }
    return {
      reports: Array.isArray(data.data) ? data.data : [],
      openCount: Number(data.openCount) || 0
    };
  },

  async updateAdminVideoError(
    reportId: string,
    action: 'restore' | 'remove' | 'dismiss'
  ): Promise<VideoPlaybackErrorReport[]> {
    const token = getAuthToken();
    const res = await fetch(`${API_BASE}/admin/video-errors/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      body: JSON.stringify({ action })
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || 'Failed to update video error report');
    }
    return Array.isArray(data.data) ? data.data : [];
  }
};


