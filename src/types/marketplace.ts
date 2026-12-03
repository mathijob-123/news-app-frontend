export type MarketplaceCategory =
  | 'mobiles'
  | 'electronics'
  | 'vehicles'
  | 'furniture'
  | 'fashion'
  | 'home_kitchen'
  | 'property'
  | 'services';

export type ProductCondition = 'Brand New' | 'Like New' | 'Good' | 'Fair';

export interface ProductSeller {
  id: string;
  name: string;
  avatar: string;
  joinedDate: string;
  verified: boolean;
  phone: string;
  whatsapp: string;
  email: string;
  rating?: number;
  totalListings?: number;
}

export interface MarketplaceProduct {
  id: string;
  title: string;
  price: number;
  priceNegotiable: boolean;
  category: MarketplaceCategory;
  subcategory?: string;
  condition: ProductCondition;
  description: string;
  location: string;
  distanceKm?: number;
  postedAt: string;
  viewsCount: number;
  images: string[];
  videoUrl?: string;
  specs: {
    brand?: string;
    model?: string;
    storage?: string;
    condition?: string;
    warranty?: string;
    year?: string;
    kmDriven?: string;
    fuel?: string;
    [key: string]: string | undefined;
  };
  seller: ProductSeller;
  status: 'active' | 'sold' | 'out_of_stock' | 'expired' | 'paused' | 'pending';
  isFavorite?: boolean;
  isMine?: boolean;
}

export type JobCategory =
  | 'IT & Software'
  | 'Sales'
  | 'Marketing'
  | 'Finance'
  | 'HR'
  | 'Customer Support'
  | 'Education'
  | 'Healthcare'
  | 'Engineering';

export type JobType = 'Full Time' | 'Part Time' | 'Contract' | 'Remote' | 'Internship';

export interface MarketplaceJob {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location: string;
  salary: string;
  jobType: JobType;
  experience: string;
  category: JobCategory;
  postedAt: string;
  description: string;
  requirements: string[];
  skills: string[];
  contactEmail: string;
  contactPhone?: string;
  applicantCount: number;
  isSaved?: boolean;
}

export type PropertyListingType = 'Buy' | 'Rent' | 'Sell' | 'Lease' | 'PG' | 'Commercial' | 'Land' | 'New Projects';

export type PropertyCategory = 'Residential' | 'Commercial' | 'Land / Plot' | 'New Project';

export type AdApprovalStatus =
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'PAYMENT_PENDING'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'REJECTED'
  | 'DISABLED';

export type AdPaymentStatus =
  | 'PAYMENT_PENDING'
  | 'PAYMENT_INITIATED'
  | 'PAYMENT_SUCCESSFUL'
  | 'PAYMENT_FAILED'
  | 'PAYMENT_VERIFIED';

export interface AdvertisementPackage {
  id: string;
  packageName: string;
  durationDays: number;
  price: number;
  isFeatured: boolean;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: string;
  updatedAt?: string;
}

export interface AdvertisementPaymentRecord {
  id: string;
  advertisement_id: string;
  user_id?: string | null;
  package_id?: string | null;
  package_name?: string | null;
  duration_days?: number | null;
  amount: number;
  payment_method: string;
  transaction_id?: string | null;
  payment_status: AdPaymentStatus;
  payment_date?: string | null;
  notes?: string | null;
  verified_by?: string | null;
  verified_at?: string | null;
  created_at?: string;
}

export interface AdvertisementAuditLog {
  id: string;
  advertisement_id: string;
  actor_id?: string | null;
  actor_role: 'admin' | 'user' | 'system';
  action: string;
  previous_state?: Record<string, any>;
  new_state?: Record<string, any>;
  notes?: string | null;
  created_at: string;
}

export interface RealEstateAdReport {
  totalSubmitted: number;
  pendingApproval: number;
  paymentPending: number;
  activeAds: number;
  expiredAds: number;
  rejectedAds: number;
  totalPaymentsReceived: number;
  verifiedPaymentsCount: number;
  pendingPaymentsAmount: number;
  pendingPaymentsCount: number;
  sellAds: number;
  leaseAds: number;
  packageWiseRevenue: Array<{
    packageId: string;
    packageName: string;
    adsCount: number;
    verifiedPaymentsCount: number;
    totalRevenue: number;
  }>;
  recentPayments: AdvertisementPaymentRecord[];
}

export type PropertyType =
  | 'Apartment'
  | 'Independent House'
  | 'Villa'
  | 'Flat'
  | 'PG'
  | 'Office'
  | 'Shop'
  | 'Showroom'
  | 'Warehouse'
  | 'Commercial Building'
  | 'Residential Plot'
  | 'Agricultural Land'
  | 'Commercial Plot'
  | 'Plot'
  | 'Commercial Office'
  | 'Luxury Highrise'
  | 'Gated Community'
  | 'Integrated Township';

export interface MarketplaceProperty {
  id: string;
  propertyId?: string;
  sellerId?: string;
  title: string;
  price: string;
  numericPrice?: number;
  priceUnit?: 'month' | 'total';
  listingType: PropertyListingType;
  propertyCategory?: PropertyCategory;
  propertyType: PropertyType;
  location: string;
  address?: string;
  area?: number;
  areaSqFt: number;
  bedrooms: number;
  bathrooms: number;
  furnishing?: string;
  propertyAge?: string;
  floor?: string;
  totalFloors?: string;
  parking?: string;
  description: string;
  sellerType?: 'Owner' | 'Agent' | 'Builder';
  contactName?: string;
  contactNumber?: string;
  whatsappNumber?: string;
  email?: string;
  photos?: string[];
  videos?: string[];
  coverImage?: string;
  images: string[];
  isVerified?: boolean;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  postedAt?: string;
  specifications?: {
    furnishing: string;
    facing?: string;
    floor?: string;
    parking?: string;
    carpetArea?: string;
    superArea?: string;
    availableFrom?: string;
  };
  owner: {
    id?: string;
    email?: string;
    name: string;
    role: 'Owner' | 'Agent' | 'Builder';
    phone: string;
    whatsapp: string;
    verified: boolean;
    avatar?: string;
    agencyName?: string;
  };
  isSaved?: boolean;
  isMine?: boolean;
  // Paid Advertisement lifecycle metadata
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
  rejectionReason?: string;
  disabledReason?: string;
  renewalRequested?: boolean;
  renewalPackageId?: string | null;
  renewalNotes?: string;
  payments?: AdvertisementPaymentRecord[];
}

export interface SellerChatMessage {
  id: string;
  productId: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: string;
  isMe: boolean;
}

export interface PostAdFormData {
  category: MarketplaceCategory;
  title: string;
  price: number;
  priceNegotiable: boolean;
  condition: ProductCondition;
  description: string;
  location: string;
  brand?: string;
  model?: string;
  storage?: string;
  ram?: string;
  year?: string;
  kmDriven?: string;
  warranty?: string;
  images: string[];
  videoUrl?: string;
  sellerName: string;
  sellerPhone: string;
  sellerWhatsApp: string;
  sellerEmail: string;
  hideExactLocation?: boolean;
}

export interface MarketplacePromoBanner {
  id: string;
  badge: string;
  title: string;
  subtitle?: string;
  buttonText: string;
  buttonLink?: string;
  actionType: 'category' | 'post_ad' | 'external' | 'search' | 'none';
  actionPayload?: string;
  imageUrl?: string;
  videoUrl?: string;
  mediaType?: 'image' | 'video';
  targetScreen?: 'all' | 'olx' | 'real_estate';
  bannerStyle?: 'full_poster' | 'split_template';
  bgGradient?: string;
  badgeBg?: string;
  btnBg?: string;
  isActive: boolean;
  orderIndex: number;
  createdAt?: string;
  updatedAt?: string;
}
