import type {
  MarketplacePromoBanner,
  AdvertisementPackage,
  AdvertisementPaymentRecord,
  AdvertisementAuditLog,
  RealEstateAdReport,
  AdApprovalStatus,
  AdPaymentStatus
} from '../types/marketplace';
import { API_BASE } from './apiConfig';
export type { MarketplacePromoBanner, AdvertisementPackage, AdvertisementPaymentRecord, AdvertisementAuditLog, RealEstateAdReport };

function getAdminAuthHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('spotlight_auth_token_v1') ||
        localStorage.getItem('spotlight_auth_token') ||
        localStorage.getItem('localpulse_auth_token')
      : null;
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra
  };
}

export interface AdminProduct {
  id: string;
  title: string;
  price: number;
  priceNegotiable: boolean;
  category: string;
  subcategory: string;
  condition: string;
  description: string;
  location: string;
  district: string;
  taluk: string;
  area: string;
  distanceKm: number;
  postedAt: string;
  viewsCount: number;
  savesCount: number;
  enquiriesCount: number;
  whatsappClicks: number;
  contactClicks: number;
  images: string[];
  videoUrl?: string | null;
  specs: Record<string, any>;
  seller: {
    id: string;
    name: string;
    avatar: string;
    phone: string;
    whatsapp: string;
    email: string;
    verified: boolean;
    joinedDate?: string;
    rating?: number;
    trustScore?: number;
  };
  status: 'active' | 'pending' | 'sold' | 'expired' | 'suspended' | 'reported' | 'rejected';
  isVerified: boolean;
  reportsCount: number;
  adminNotes?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminJob {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  recruiterName: string;
  contactPhone?: string;
  contactEmail: string;
  whatsappNumber?: string;
  location: string;
  district: string;
  area: string;
  salary: string;
  minSalary?: number;
  maxSalary?: number;
  jobType: string;
  experience: string;
  education: string;
  category: string;
  skills: string[];
  requirements: string[];
  benefits: string[];
  description: string;
  openingsCount: number;
  postedDate: string;
  expiryDate: string;
  viewsCount: number;
  applicantCount: number;
  savesCount: number;
  reportsCount: number;
  status: 'active' | 'pending' | 'expired' | 'closed' | 'reported' | 'suspended' | 'rejected';
  isVerified: boolean;
  adminNotes?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProperty {
  id: string;
  title: string;
  price: string;
  numericPrice: number;
  priceUnit: string;
  listingType: string;
  propertyCategory: string;
  propertyType: string;
  location: string;
  district: string;
  taluk: string;
  area: string;
  areaSqFt: number;
  superBuiltUpArea: number;
  plotArea: number;
  bedrooms: number;
  bathrooms: number;
  furnishing: string;
  propertyAge?: string;
  floor?: string;
  totalFloors?: string;
  parking?: string;
  sellerType: string;
  contactName?: string;
  contactNumber?: string;
  whatsappNumber?: string;
  email?: string;
  description: string;
  photos: string[];
  videos: string[];
  images: string[];
  coverImage?: string;
  specifications: Record<string, any>;
  owner: {
    name?: string;
    role?: string;
    phone?: string;
    whatsapp?: string;
    verified?: boolean;
    [key: string]: any;
  };
  viewsCount: number;
  savesCount: number;
  enquiriesCount: number;
  whatsappClicks: number;
  contactClicks: number;
  reportsCount: number;
  isVerified: boolean;
  status: 'active' | 'pending' | 'pending_approval' | 'payment_pending' | 'approved' | 'sold' | 'expired' | 'suspended' | 'reported' | 'rejected' | 'disabled';
  address?: string;
  approvalStatus?: AdApprovalStatus;
  paymentStatus?: AdPaymentStatus;
  packageId?: string | null;
  packageName?: string | null;
  adPrice?: number | null;
  durationDays?: number | null;
  isFeatured?: boolean;
  submittedAt?: string | null;
  approvedAt?: string | null;
  activatedAt?: string | null;
  expiresAt?: string | null;
  isActive?: boolean;
  remainingDays?: number | null;
  disabledReason?: string;
  renewalRequested?: boolean;
  renewalPackageId?: string | null;
  renewalNotes?: string;
  adminEditedData?: Record<string, any>;
  payments?: AdvertisementPaymentRecord[];
  adminNotes?: string;
  rejectionReason?: string;
  postedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMarketplaceUser {
  id: string;
  name: string;
  avatar: string;
  email: string;
  phone: string;
  whatsapp: string;
  location: string;
  createdAt: string;
  verified: boolean;
  trustScore: number;
  olxListingsCount: number;
  jobPostsCount: number;
  propertyPostsCount: number;
  totalViews: number;
  totalEnquiries: number;
  reportsReceived: number;
  accountStatus: 'active' | 'suspended' | 'blocked';
}

export interface AdminMarketplaceReport {
  id: string;
  itemType: 'product' | 'job' | 'property' | 'user';
  itemId: string;
  reportedUserId?: string;
  reporterId?: string;
  reporterName: string;
  reporterContact?: string;
  reason: string;
  description: string;
  status: 'new' | 'under_review' | 'resolved' | 'rejected' | 'escalated';
  assignedModerator: string;
  adminNotes?: string;
  resolution?: string;
  createdAt: string;
  updatedAt: string;
}

export interface MarketplaceStats {
  olx: {
    totalListings: number;
    activeListings: number;
    soldListings: number;
    pendingListings: number;
    totalViews: number;
    totalEnquiries: number;
  };
  jobs: {
    totalJobs: number;
    activeJobs: number;
    applications: number;
    expiredJobs: number;
  };
  realEstate: {
    totalProperties: number;
    rentListings: number;
    buyListings: number;
    landListings: number;
    commercialListings: number;
    totalEnquiries: number;
  };
  users: {
    totalUsers: number;
    newUsers: number;
    verifiedUsers: number;
    reportedUsers: number;
  };
  reports: {
    openReports: number;
    resolvedReports: number;
    pendingModeration: number;
  };
}

export const marketplaceAdminService = {
  // PRODUCTS
  async getProducts(params?: { status?: string; category?: string; search?: string }): Promise<AdminProduct[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    const res = await fetch(`${API_BASE}/marketplace/admin/products?${qs.toString()}`);
    const data = await res.json();
    return data.products || [];
  },

  async updateProduct(id: string, updates: Partial<AdminProduct>): Promise<AdminProduct> {
    const res = await fetch(`${API_BASE}/marketplace/admin/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return data.product;
  },

  async deleteProduct(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/products/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return Boolean(data.success);
  },

  // JOBS
  async getJobs(params?: { status?: string; category?: string; search?: string }): Promise<AdminJob[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    const res = await fetch(`${API_BASE}/marketplace/admin/jobs?${qs.toString()}`);
    const data = await res.json();
    return data.jobs || [];
  },

  async updateJob(id: string, updates: Partial<AdminJob>): Promise<AdminJob> {
    const res = await fetch(`${API_BASE}/marketplace/admin/jobs/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return data.job;
  },

  async deleteJob(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/jobs/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return Boolean(data.success);
  },

  // PROPERTIES (REAL ESTATE PAID ADS)
  async getProperties(params?: { tab?: string; status?: string; listingType?: string; propertyType?: string; search?: string }): Promise<AdminProperty[]> {
    const qs = new URLSearchParams();
    if (params?.tab) qs.set('tab', params.tab);
    if (params?.status) qs.set('status', params.status);
    if (params?.listingType) qs.set('listingType', params.listingType);
    if (params?.propertyType) qs.set('propertyType', params.propertyType);
    if (params?.search) qs.set('search', params.search);
    const res = await fetch(`${API_BASE}/marketplace/admin/properties?${qs.toString()}`, {
      headers: getAdminAuthHeaders()
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || `Admin properties load failed (${res.status})`);
    }
    return data.properties || [];
  },

  async updateProperty(id: string, updates: Partial<AdminProperty>): Promise<AdminProperty> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update advertisement');
    return data.property;
  },

  async approveProperty(
    id: string,
    payload: { packageId?: string; adPrice?: number; durationDays?: number; isFeatured?: boolean; adminNotes?: string }
  ): Promise<{ success: boolean; message?: string; property?: AdminProperty; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/approve`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return await res.json();
  },

  async rejectProperty(id: string, reason: string): Promise<{ success: boolean; property?: AdminProperty; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/reject`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ reason })
    });
    return await res.json();
  },

  async verifyPropertyPayment(
    id: string,
    payload: {
      amount?: number;
      paymentMethod: string;
      transactionId?: string;
      paymentDate?: string;
      notes?: string;
      activateNow?: boolean;
    }
  ): Promise<{ success: boolean; property?: AdminProperty; error?: string; code?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/verify-payment`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return await res.json();
  },

  async activateProperty(
    id: string,
    payload?: { durationDays?: number }
  ): Promise<{ success: boolean; property?: AdminProperty; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/activate`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(payload || {})
    });
    return await res.json();
  },

  async disableProperty(id: string, reason?: string): Promise<{ success: boolean; property?: AdminProperty; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/disable`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify({ reason })
    });
    return await res.json();
  },

  async extendProperty(
    id: string,
    payload: { extraDays: number; notes?: string }
  ): Promise<{ success: boolean; property?: AdminProperty; expiresAt?: string; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/extend`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return await res.json();
  },

  async getPropertyAuditLogs(id: string): Promise<{ logs: AdvertisementAuditLog[]; payments: AdvertisementPaymentRecord[] }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}/audit-logs`, {
      headers: getAdminAuthHeaders()
    });
    const data = await res.json();
    return { logs: data.logs || [], payments: data.payments || [] };
  },

  async deleteProperty(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/properties/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAdminAuthHeaders()
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  // ADVERTISEMENT PACKAGE SETTINGS
  async getAdPackages(): Promise<AdvertisementPackage[]> {
    const res = await fetch(`${API_BASE}/marketplace/admin/ad-packages`, {
      headers: getAdminAuthHeaders()
    });
    const data = await res.json();
    return data.packages || [];
  },

  async createAdPackage(payload: Partial<AdvertisementPackage>): Promise<{ success: boolean; package?: AdvertisementPackage; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/ad-packages`, {
      method: 'POST',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return await res.json();
  },

  async updateAdPackage(id: string, payload: Partial<AdvertisementPackage>): Promise<{ success: boolean; package?: AdvertisementPackage; error?: string }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/ad-packages/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: getAdminAuthHeaders(),
      body: JSON.stringify(payload)
    });
    return await res.json();
  },

  async deleteAdPackage(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/ad-packages/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAdminAuthHeaders()
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  // REAL ESTATE REPORTS & EXPIRY SWEEP
  async getRealEstateReports(params?: { startDate?: string; endDate?: string }): Promise<RealEstateAdReport | null> {
    const qs = new URLSearchParams();
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    const res = await fetch(`${API_BASE}/marketplace/admin/real-estate-reports?${qs.toString()}`, {
      headers: getAdminAuthHeaders()
    });
    const data = await res.json();
    return data.report || null;
  },

  getRealEstateReportCsvUrl(params?: { startDate?: string; endDate?: string }): string {
    const qs = new URLSearchParams();
    qs.set('format', 'csv');
    if (params?.startDate) qs.set('startDate', params.startDate);
    if (params?.endDate) qs.set('endDate', params.endDate);
    return `${API_BASE}/marketplace/admin/real-estate-reports?${qs.toString()}`;
  },

  async triggerExpireAds(): Promise<{ expiredCount: number }> {
    const res = await fetch(`${API_BASE}/marketplace/cron/expire-ads`, {
      method: 'POST',
      headers: getAdminAuthHeaders()
    });
    return await res.json();
  },

  // USERS
  async getUsers(params?: { status?: string; search?: string }): Promise<AdminMarketplaceUser[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const res = await fetch(`${API_BASE}/marketplace/admin/users?${qs.toString()}`);
    const data = await res.json();
    return data.users || [];
  },

  async getUserActivity(id: string): Promise<{
    userId: string;
    products: any[];
    properties: any[];
    jobs: any[];
    reports: any[];
  }> {
    const res = await fetch(`${API_BASE}/marketplace/admin/users/${id}/activity`);
    const data = await res.json();
    return data.activity || { userId: id, products: [], properties: [], jobs: [], reports: [] };
  },

  async updateUserStatus(id: string, updates: { verified?: boolean; trustScore?: number; accountStatus?: string; reason?: string }): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/users/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  // REPORTS
  async getReports(params?: { status?: string; itemType?: string; search?: string }): Promise<AdminMarketplaceReport[]> {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.itemType) qs.set('itemType', params.itemType);
    if (params?.search) qs.set('search', params.search);
    const res = await fetch(`${API_BASE}/marketplace/admin/reports?${qs.toString()}`);
    const data = await res.json();
    return data.reports || [];
  },

  async updateReport(id: string, updates: Partial<AdminMarketplaceReport>): Promise<AdminMarketplaceReport> {
    const res = await fetch(`${API_BASE}/marketplace/admin/reports/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return data.report;
  },

  async deleteReport(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/reports/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return Boolean(data.success);
  },

  // STATS
  async getStats(): Promise<MarketplaceStats> {
    const res = await fetch(`${API_BASE}/marketplace/admin/stats`);
    const data = await res.json();
    return data.stats;
  },

  // PROMOTIONAL BANNERS
  async getBanners(): Promise<MarketplacePromoBanner[]> {
    const res = await fetch(`${API_BASE}/marketplace/admin/banners`);
    const data = await res.json();
    return data.banners || [];
  },

  async createBanner(banner: Partial<MarketplacePromoBanner>): Promise<MarketplacePromoBanner> {
    const res = await fetch(`${API_BASE}/marketplace/admin/banners`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(banner)
    });
    const data = await res.json();
    return data.banner;
  },

  async updateBanner(id: string, updates: Partial<MarketplacePromoBanner>): Promise<MarketplacePromoBanner> {
    const res = await fetch(`${API_BASE}/marketplace/admin/banners/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates)
    });
    const data = await res.json();
    return data.banner;
  },

  async deleteBanner(id: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/banners/${id}`, { method: 'DELETE' });
    const data = await res.json();
    return Boolean(data.success);
  },

  async reorderBanners(bannerIds: string[]): Promise<boolean> {
    const res = await fetch(`${API_BASE}/marketplace/admin/banners/reorder`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bannerIds })
    });
    const data = await res.json();
    return Boolean(data.success);
  },

  async resetBanners(): Promise<MarketplacePromoBanner[]> {
    const res = await fetch(`${API_BASE}/marketplace/admin/banners/reset`, { method: 'POST' });
    const data = await res.json();
    return data.banners || [];
  },

  async getSectionStatus(): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/marketplace/admin/banners/section-status`);
      const data = await res.json();
      return data.isSectionEnabled !== false;
    } catch {
      return true;
    }
  },

  async toggleSection(enabled: boolean): Promise<boolean> {
    try {
      const res = await fetch(`${API_BASE}/marketplace/admin/banners/section-toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled })
      });
      const data = await res.json();
      return data.isSectionEnabled !== false;
    } catch {
      return enabled;
    }
  },

  async getPlacementStatus(): Promise<'top' | 'between' | 'both'> {
    try {
      const res = await fetch(`${API_BASE}/marketplace/admin/banners/placement-status`);
      const data = await res.json();
      return data.placement || 'both';
    } catch {
      return 'both';
    }
  },

  async updatePlacement(placement: 'top' | 'between' | 'both'): Promise<'top' | 'between' | 'both'> {
    try {
      const res = await fetch(`${API_BASE}/marketplace/admin/banners/placement-toggle`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ placement })
      });
      const data = await res.json();
      return data.placement || placement;
    } catch {
      return placement;
    }
  }
};

