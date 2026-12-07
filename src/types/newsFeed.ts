export const NEWS_FEED_NAV_TABS = [
  'Top',
  'Local',
  'Tamil Nadu',
  'India',
  'Business',
  'Sports',
  'Breaking News'
] as const;

export type NewsFeedNavTab = (typeof NEWS_FEED_NAV_TABS)[number];

export const NEWS_POST_CATEGORIES = [
  'Local News',
  'Politics',
  'Education',
  'Business',
  'Sports',
  'Crime',
  'Weather',
  'Events',
  'Entertainment',
  'Government Updates',
  'General News'
] as const;

export type NewsPostCategory = (typeof NEWS_POST_CATEGORIES)[number];

export type NewsSortOption = 'latest' | 'trending' | 'most_viewed';

export interface PublicNewsPost {
  id: string;
  creatorId?: string | null;
  publisherType: 'USER' | 'NEWS_CREATOR' | 'ADMIN';
  publisherName: string;
  headline: string;
  description: string;
  thumbnail: string;
  videoUrl?: string | null;
  category: string;
  language: 'Tamil' | 'English';
  location: string;
  district: string;
  state: string;
  newsSource?: string | null;
  isBreaking: boolean;
  isFeatured: boolean;
  viewsCount: number;
  readingTimeMinutes: number;
  publishedAt: string;
  createdAt: string;
}

export interface ManagedNewsPost extends PublicNewsPost {
  userId?: string | null;
  submitterName: string;
  submitterMobile?: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason?: string | null;
  approvedAt?: string | null;
  approvedBy?: string | null;
  updatedAt: string;
  deletedAt?: string | null;
}

export interface NewsCreatorProfile {
  id: string;
  userId?: string | null;
  creatorId: string;
  fullName: string;
  mediaName?: string | null;
  profilePhoto?: string | null;
  location: string;
  district: string;
  state: string;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  accountStatus: 'ACTIVE' | 'SUSPENDED';
  otpVerified: boolean;
  about?: string | null;
  mobileNumber?: string;
  email?: string;
  address?: string | null;
  verificationDocument?: string | null;
  createdAt: string;
  updatedAt: string;
  totalPosts?: number;
  approvedPosts?: number;
  pendingPosts?: number;
}

export interface NewsCreatorStats {
  totalSubmitted: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  totalViews: number;
}

export interface NewsLocationItem {
  id: string;
  name: string;
  slug: string;
  district: string;
  state: string;
  isActive: boolean;
  displayOrder: number;
  createdAt?: string;
}

export interface NewsHomeResponse {
  success: boolean;
  breakingNews: PublicNewsPost[];
  trendingNews: PublicNewsPost[];
  latestNews: PublicNewsPost[];
  localUpdates: PublicNewsPost[];
  localLocations: string[];
  locationItems?: NewsLocationItem[];
  categories: string[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    hasMore: boolean;
  };
}

export interface AdminNewsCounts {
  pending: number;
  approved: number;
  rejected: number;
  breaking: number;
  trending: number;
  all: number;
  creatorsPending: number;
  creatorsTotal: number;
}

export interface NewsAdminLogItem {
  id: string;
  admin_id: string;
  news_id?: string | null;
  creator_id?: string | null;
  action: string;
  remarks?: string | null;
  created_at: string;
}
