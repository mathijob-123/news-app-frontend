import { API_BASE } from './apiConfig';
import type {
  AdminNewsCounts,
  ManagedNewsPost,
  NewsAdminLogItem,
  NewsCreatorProfile,
  NewsCreatorStats,
  NewsHomeResponse,
  NewsLocationItem,
  PublicNewsPost
} from '../types/newsFeed';

const CREATOR_TOKEN_KEY = 'spotlight_news_creator_token_v1';
const BOOKMARKS_KEY = 'spotlight_news_bookmarks_v1';
const VIEWER_KEY = 'spotlight_news_viewer_id_v1';

function getUserAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return (
    localStorage.getItem('spotlight_auth_token_v1') ||
    localStorage.getItem('spotlight_auth_token') ||
    localStorage.getItem('localpulse_auth_token')
  );
}

export function getNewsCreatorToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(CREATOR_TOKEN_KEY);
}

export function setNewsCreatorToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  if (token) {
    localStorage.setItem(CREATOR_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(CREATOR_TOKEN_KEY);
  }
}

export function getBookmarkedNewsIds(): string[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function toggleBookmarkedNewsId(newsId: string): string[] {
  const curr = getBookmarkedNewsIds();
  const next = curr.includes(newsId) ? curr.filter((id) => id !== newsId) : [newsId, ...curr];
  localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next));
  return next;
}

export function getOrCreateNewsViewerId(): string {
  try {
    let id = localStorage.getItem(VIEWER_KEY);
    if (!id) {
      id = `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
      localStorage.setItem(VIEWER_KEY, id);
    }
    return id;
  } catch {
    return 'anon';
  }
}

async function jsonRequest<T>(url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    throw new Error(data?.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const newsFeedService = {
  // ---------------- PUBLIC FEED ----------------
  async getHomeFeed(params: {
    location?: string;
    district?: string;
    navTab?: string;
    localLocation?: string;
    category?: string;
    search?: string;
    sort?: string;
    page?: number;
    limit?: number;
  }): Promise<NewsHomeResponse> {
    const qs = new URLSearchParams();
    if (params.location) qs.set('location', params.location);
    if (params.district) qs.set('district', params.district);
    if (params.navTab) qs.set('navTab', params.navTab);
    if (params.localLocation) qs.set('localLocation', params.localLocation);
    if (params.category) qs.set('category', params.category);
    if (params.search) qs.set('search', params.search);
    if (params.sort) qs.set('sort', params.sort);
    if (params.page) qs.set('page', String(params.page));
    if (params.limit) qs.set('limit', String(params.limit));
    return jsonRequest<NewsHomeResponse>(`${API_BASE}/news/home?${qs.toString()}`);
  },

  async listNews(params: {
    navTab?: string;
    category?: string;
    location?: string;
    district?: string;
    search?: string;
    creatorId?: string;
    dateFrom?: string;
    dateTo?: string;
    sort?: string;
    onlyBreaking?: boolean;
    page?: number;
    limit?: number;
  }) {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        qs.set(k, String(v));
      }
    });
    return jsonRequest<{
      success: boolean;
      items: PublicNewsPost[];
      pagination: { page: number; limit: number; total: number; hasMore: boolean };
    }>(`${API_BASE}/news?${qs.toString()}`);
  },

  async getNewsById(id: string): Promise<PublicNewsPost> {
    const token = getNewsCreatorToken() || getUserAuthToken();
    const res = await jsonRequest<{ success: boolean; post: PublicNewsPost }>(
      `${API_BASE}/news/${encodeURIComponent(id)}`,
      token ? { headers: { Authorization: `Bearer ${token}` } } : {}
    );
    return res.post;
  },

  async recordView(newsId: string): Promise<{ views_count: number; incremented: boolean }> {
    const viewerId = getOrCreateNewsViewerId();
    const res = await fetch(`${API_BASE}/news/${encodeURIComponent(newsId)}/view`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ viewerId })
    });
    const data = await res.json().catch(() => ({}));
    return {
      views_count: Number(data?.views_count || 0),
      incremented: Boolean(data?.incremented)
    };
  },

  // ---------------- NEWS CREATOR AUTH & PROFILE ----------------
  async registerCreator(payload: {
    fullName: string;
    mediaName?: string;
    mobileNumber: string;
    email: string;
    password: string;
    profilePhoto?: string;
    location: string;
    district: string;
    state: string;
    address?: string;
    verificationDocument?: string;
    about?: string;
    userId?: string;
  }): Promise<{ token: string; creator: NewsCreatorProfile }> {
    const userToken = getUserAuthToken();
    const data = await jsonRequest<{ success: boolean; token: string; creator: NewsCreatorProfile }>(
      `${API_BASE}/news/creators/register`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(userToken ? { Authorization: `Bearer ${userToken}` } : {})
        },
        body: JSON.stringify(payload)
      }
    );
    setNewsCreatorToken(data.token);
    return { token: data.token, creator: data.creator };
  },

  async loginCreator(identifier: string, password: string): Promise<{ token: string; creator: NewsCreatorProfile }> {
    const data = await jsonRequest<{ success: boolean; token: string; creator: NewsCreatorProfile }>(
      `${API_BASE}/news/creators/login`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password })
      }
    );
    setNewsCreatorToken(data.token);
    return { token: data.token, creator: data.creator };
  },

  async sendCreatorOtp() {
    const token = getNewsCreatorToken();
    if (!token) throw new Error('Creator login required');
    return jsonRequest<{ success: boolean; smsProviderConfigured: boolean; message: string; devOtp?: string }>(
      `${API_BASE}/news/creators/send-otp`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      }
    );
  },

  async verifyCreatorOtp(otp: string): Promise<NewsCreatorProfile> {
    const token = getNewsCreatorToken();
    if (!token) throw new Error('Creator login required');
    const data = await jsonRequest<{ success: boolean; creator: NewsCreatorProfile }>(
      `${API_BASE}/news/creators/verify-otp`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ otp })
      }
    );
    return data.creator;
  },

  async getMyCreatorProfile(): Promise<NewsCreatorProfile> {
    const token = getNewsCreatorToken();
    if (!token) throw new Error('Not signed in as News Creator');
    const data = await jsonRequest<{ success: boolean; creator: NewsCreatorProfile }>(
      `${API_BASE}/news/creators/me`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data.creator;
  },

  async updateMyCreatorProfile(updates: Partial<NewsCreatorProfile>): Promise<NewsCreatorProfile> {
    const token = getNewsCreatorToken();
    if (!token) throw new Error('Not signed in as News Creator');
    const data = await jsonRequest<{ success: boolean; creator: NewsCreatorProfile }>(
      `${API_BASE}/news/creators/me`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      }
    );
    return data.creator;
  },

  // ---------------- SUBMITTER & CREATOR NEWS CRUD ----------------
  async submitNews(
    payload: {
      headline: string;
      description: string;
      thumbnail: string;
      videoUrl?: string;
      category: string;
      location: string;
      district: string;
      state: string;
      language: 'Tamil' | 'English';
      newsSource?: string;
    },
    preferCreatorAuth = false
  ): Promise<ManagedNewsPost> {
    const token = preferCreatorAuth
      ? getNewsCreatorToken() || getUserAuthToken()
      : getNewsCreatorToken() || getUserAuthToken();
    if (!token) throw new Error('Please sign in to submit news.');

    const data = await jsonRequest<{ success: boolean; post: ManagedNewsPost }>(
      `${API_BASE}/news/submit`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      }
    );
    return data.post;
  },

  async getMySubmittedNews(preferCreatorAuth = false): Promise<{ items: ManagedNewsPost[]; stats: NewsCreatorStats }> {
    const token = preferCreatorAuth
      ? getNewsCreatorToken() || getUserAuthToken()
      : getUserAuthToken() || getNewsCreatorToken();
    if (!token) throw new Error('Sign in required.');
    return jsonRequest<{ success: boolean; items: ManagedNewsPost[]; stats: NewsCreatorStats }>(
      `${API_BASE}/news/my-news`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
  },

  async updateMyNews(id: string, updates: Partial<ManagedNewsPost>, preferCreatorAuth = false): Promise<ManagedNewsPost> {
    const token = preferCreatorAuth
      ? getNewsCreatorToken() || getUserAuthToken()
      : getUserAuthToken() || getNewsCreatorToken();
    if (!token) throw new Error('Sign in required.');
    const data = await jsonRequest<{ success: boolean; post: ManagedNewsPost }>(
      `${API_BASE}/news/my-news/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      }
    );
    return data.post;
  },

  async deleteMyPendingNews(id: string, preferCreatorAuth = false): Promise<void> {
    const token = preferCreatorAuth
      ? getNewsCreatorToken() || getUserAuthToken()
      : getUserAuthToken() || getNewsCreatorToken();
    if (!token) throw new Error('Sign in required.');
    await jsonRequest(`${API_BASE}/news/my-news/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  },

  // ---------------- ADMIN NEWS MANAGEMENT ----------------
  async getAdminPosts(params: { tab: string; search?: string; category?: string }) {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const qs = new URLSearchParams();
    qs.set('tab', params.tab);
    if (params.search) qs.set('search', params.search);
    if (params.category) qs.set('category', params.category);
    return jsonRequest<{
      success: boolean;
      items: ManagedNewsPost[];
      counts: AdminNewsCounts;
    }>(`${API_BASE}/news/admin/posts?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
  },

  async adminCreateNews(payload: {
    headline: string;
    description: string;
    thumbnail: string;
    videoUrl?: string;
    category: string;
    location: string;
    district: string;
    state: string;
    language: 'Tamil' | 'English';
    newsSource?: string;
    isBreaking?: boolean;
    isFeatured?: boolean;
  }): Promise<ManagedNewsPost> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; post: ManagedNewsPost }>(
      `${API_BASE}/news/admin/posts`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      }
    );
    return data.post;
  },

  async adminUpdateNews(id: string, updates: Partial<ManagedNewsPost>): Promise<ManagedNewsPost> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; post: ManagedNewsPost }>(
      `${API_BASE}/news/admin/posts/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      }
    );
    return data.post;
  },

  async adminApproveNews(id: string, opts?: { isBreaking?: boolean; isFeatured?: boolean }): Promise<ManagedNewsPost> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; post: ManagedNewsPost }>(
      `${API_BASE}/news/admin/posts/${encodeURIComponent(id)}/approve`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(opts || {})
      }
    );
    return data.post;
  },

  async adminRejectNews(id: string, reason: string): Promise<ManagedNewsPost> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; post: ManagedNewsPost }>(
      `${API_BASE}/news/admin/posts/${encodeURIComponent(id)}/reject`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ reason })
      }
    );
    return data.post;
  },

  async adminSoftDeleteNews(id: string): Promise<void> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    await jsonRequest(`${API_BASE}/news/admin/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  },

  async adminGetCreators(): Promise<NewsCreatorProfile[]> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; creators: NewsCreatorProfile[] }>(
      `${API_BASE}/news/admin/creators`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data.creators;
  },

  async adminUpdateCreatorStatus(
    creatorRowId: string,
    updates: { verificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED'; accountStatus?: 'ACTIVE' | 'SUSPENDED' }
  ): Promise<NewsCreatorProfile> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; creator: NewsCreatorProfile }>(
      `${API_BASE}/news/admin/creators/${encodeURIComponent(creatorRowId)}/status`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      }
    );
    return data.creator;
  },

  async adminGetLogs(): Promise<NewsAdminLogItem[]> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; logs: NewsAdminLogItem[] }>(
      `${API_BASE}/news/admin/logs`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data.logs;
  },

  // ---------------- LOCATIONS MANAGEMENT ----------------
  async getPublicLocations(): Promise<NewsLocationItem[]> {
    const data = await jsonRequest<{ success: boolean; locations: NewsLocationItem[] }>(
      `${API_BASE}/news/locations`
    );
    return data.locations || [];
  },

  async adminGetLocations(): Promise<NewsLocationItem[]> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; locations: NewsLocationItem[] }>(
      `${API_BASE}/news/admin/locations`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    return data.locations || [];
  },

  async adminCreateLocation(payload: {
    name: string;
    district: string;
    state: string;
    displayOrder?: number;
    isActive?: boolean;
  }): Promise<NewsLocationItem> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; location: NewsLocationItem }>(
      `${API_BASE}/news/admin/locations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      }
    );
    return data.location;
  },

  async adminUpdateLocation(
    id: string,
    updates: Partial<NewsLocationItem>
  ): Promise<NewsLocationItem> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    const data = await jsonRequest<{ success: boolean; location: NewsLocationItem }>(
      `${API_BASE}/news/admin/locations/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(updates)
      }
    );
    return data.location;
  },

  async adminDeleteLocation(id: string): Promise<void> {
    const token = getUserAuthToken();
    if (!token) throw new Error('Admin login required');
    await jsonRequest(`${API_BASE}/news/admin/locations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
  }
};
