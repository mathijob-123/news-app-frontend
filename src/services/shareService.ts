import { Share } from '@capacitor/share';
import type { VideoPost } from '../types';
import type { PublicNewsPost } from '../types/newsFeed';
import type { MarketplaceJob, MarketplaceProduct, MarketplaceProperty } from '../types/marketplace';
import { API_BASE } from './apiConfig';

export type ShareContentType = 'news' | 'reel' | 'profile' | 'product' | 'property' | 'job';

export interface SharePayload {
  type: ShareContentType;
  id: string;
  title: string;
  subtitle?: string;
  description?: string;
  locationText?: string;
  imageUrl?: string;
  shareUrl: string;
  whatsappText: string;
  nativeTitle: string;
  nativeText: string;
}

export interface PublicProfileSummary {
  kind: 'user' | 'creator';
  id: string;
  displayName: string;
  fullName?: string;
  mediaName?: string | null;
  handle: string;
  avatar?: string | null;
  bio: string;
  location: string;
  trustScore?: number;
  verified: boolean;
}

export function getCanonicalShareBaseUrl(): string {
  const envDomain = (
    import.meta.env.VITE_CUSTOM_DOMAIN || import.meta.env.VITE_SITE_URL
  ) as string | undefined;
  if (envDomain && envDomain.trim() && !envDomain.includes('vercel.app')) {
    return envDomain.trim().replace(/\/+$/, '');
  }

  if (typeof window !== 'undefined' && window.location.origin) {
    const origin = window.location.origin.replace(/\/+$/, '');
    const hostname = (window.location.hostname || '').toLowerCase();
    const isCapacitorLocal =
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'file:' ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1';

    if (!isCapacitorLocal) {
      if (hostname === 'spotlight360.in' || hostname === 'www.spotlight360.in') {
        return 'https://www.spotlight360.in';
      }
      return origin;
    }
  }

  return 'https://www.spotlight360.in';
}

export function buildNewsSharePayload(article: PublicNewsPost): SharePayload {
  const base = getCanonicalShareBaseUrl();
  const shareUrl = `${base}/news/${encodeURIComponent(article.id)}`;
  const locationText = [article.location, article.district].filter(Boolean).join(', ') || 'Tamil Nadu';
  const descSnippet = String(article.description || '').trim().slice(0, 140);
  const ellipsis = String(article.description || '').trim().length > 140 ? '...' : '';

  const textBody = [
    `📰 *${article.headline}*`,
    descSnippet ? `${descSnippet}${ellipsis}` : '',
    `📂 Category: ${article.category}`,
    `📍 Location: ${locationText}`
  ]
    .filter(Boolean)
    .join('\n');

  return {
    type: 'news',
    id: article.id,
    title: article.headline,
    subtitle: `${article.category} • ${locationText}`,
    description: descSnippet ? `${descSnippet}${ellipsis}` : undefined,
    locationText,
    imageUrl: article.thumbnail,
    shareUrl,
    whatsappText: `${textBody}\n\n🔗 Read News:\n${shareUrl}`,
    nativeTitle: article.headline,
    nativeText: textBody
  };
}

export function buildReelSharePayload(post: VideoPost): SharePayload {
  const base = getCanonicalShareBaseUrl();
  const shareUrl = `${base}/reel/${encodeURIComponent(post.id)}`;
  const title = post.headline || 'Spotlight 360 Ground Report';
  const locationText =
    post.location?.placeName ||
    post.location?.neighborhood ||
    post.location?.district ||
    post.district ||
    'Hyperlocal Report';

  const textBody = `🔴 Spotlight 360 | Ground Report\n📍 Location: ${locationText}\n🎬 Headline: ${title}`;

  return {
    type: 'reel',
    id: post.id,
    title,
    subtitle: locationText,
    locationText,
    imageUrl: post.thumbnailUrl,
    shareUrl,
    whatsappText: `${textBody}\n\n▶️ Watch Reel:\n${shareUrl}`,
    nativeTitle: title,
    nativeText: textBody
  };
}

export function buildProfileSharePayload(profile: {
  id: string;
  displayName: string;
  handle?: string;
  location?: string;
  avatar?: string | null;
  bio?: string;
}): SharePayload {
  const base = getCanonicalShareBaseUrl();
  const shareUrl = `${base}/user/${encodeURIComponent(profile.id)}`;
  const name = profile.displayName || 'Spotlight360 Reporter';
  const locationText = profile.location || 'Tamil Nadu';
  const handleLine = profile.handle ? ` (@${profile.handle})` : '';

  const textBody = [
    `👤 *${name}*${handleLine}`,
    profile.bio ? profile.bio.slice(0, 120) : '',
    `📍 Location: ${locationText}`
  ]
    .filter(Boolean)
    .join('\n');

  return {
    type: 'profile',
    id: profile.id,
    title: `${name}${handleLine}`,
    subtitle: locationText,
    description: profile.bio,
    locationText,
    imageUrl: profile.avatar || undefined,
    shareUrl,
    whatsappText: `${textBody}\n\n🔗 View Profile on Spotlight360:\n${shareUrl}`,
    nativeTitle: `${name} | Spotlight360 Profile`,
    nativeText: textBody
  };
}

export function buildProductSharePayload(product: MarketplaceProduct): SharePayload {
  const base = getCanonicalShareBaseUrl();
  const shareUrl = `${base}/product/${encodeURIComponent(product.id)}`;
  const priceNum = Number(product.price);
  const priceText = !Number.isNaN(priceNum) && priceNum > 0
    ? `₹${priceNum.toLocaleString('en-IN')}`
    : String(product.price || '');
  const locationText = product.location || 'Local Marketplace';

  const textBody = [
    `🛍 *${product.title}*`,
    priceText ? `💰 Price: ${priceText}` : '',
    `📍 Location: ${locationText}`
  ]
    .filter(Boolean)
    .join('\n');

  return {
    type: 'product',
    id: product.id,
    title: product.title,
    subtitle: `${priceText ? `${priceText} • ` : ''}${locationText}`,
    locationText,
    imageUrl: product.images?.[0],
    shareUrl,
    whatsappText: `${textBody}\n\n🔗 View Listing:\n${shareUrl}`,
    nativeTitle: `${product.title}${priceText ? ` — ${priceText}` : ''}`,
    nativeText: textBody
  };
}

export function buildPropertySharePayload(property: MarketplaceProperty): SharePayload {
  const base = getCanonicalShareBaseUrl();
  const shareUrl = `${base}/property/${encodeURIComponent(property.id)}`;
  const locationText = property.location || 'Real Estate';

  const textBody = [
    `🏠 *${property.title}*`,
    property.price ? `💰 Price: ${property.price}` : '',
    `📍 Location: ${locationText}`
  ]
    .filter(Boolean)
    .join('\n');

  return {
    type: 'property',
    id: property.id,
    title: property.title,
    subtitle: `${property.price ? `${property.price} • ` : ''}${locationText}`,
    locationText,
    imageUrl: property.images?.[0],
    shareUrl,
    whatsappText: `${textBody}\n\n🔗 View Property:\n${shareUrl}`,
    nativeTitle: `${property.title}${property.price ? ` — ${property.price}` : ''}`,
    nativeText: textBody
  };
}

export function buildJobSharePayload(job: MarketplaceJob): SharePayload {
  const base = getCanonicalShareBaseUrl();
  const shareUrl = `${base}/job/${encodeURIComponent(job.id)}`;
  const locationText = job.location || 'Local Jobs';

  const textBody = [
    `💼 *${job.title}*`,
    job.company ? `🏢 Company: ${job.company}` : '',
    job.salary ? `💰 Salary: ${job.salary}` : '',
    `📍 Location: ${locationText}`
  ]
    .filter(Boolean)
    .join('\n');

  return {
    type: 'job',
    id: job.id,
    title: job.title,
    subtitle: `${job.company ? `${job.company} • ` : ''}${locationText}`,
    locationText,
    imageUrl: job.companyLogo,
    shareUrl,
    whatsappText: `${textBody}\n\n🔗 View Job:\n${shareUrl}`,
    nativeTitle: `${job.title}${job.company ? ` at ${job.company}` : ''}`,
    nativeText: textBody
  };
}

export function isNativeCapacitorEnv(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'file:' ||
      (window.location.hostname === 'localhost' && !window.location.port))
  );
}

export function openWhatsAppShare(payload: SharePayload): void {
  const waUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(payload.whatsappText)}`;
  window.open(waUrl, '_blank', 'noopener,noreferrer');
}

export async function copyShareUrl(shareUrl: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      return true;
    }
    const input = document.createElement('input');
    input.value = shareUrl;
    document.body.appendChild(input);
    input.select();
    document.execCommand('copy');
    document.body.removeChild(input);
    return true;
  } catch {
    return false;
  }
}

export async function triggerNativeOrWebShare(payload: SharePayload): Promise<'shared' | 'copied' | 'cancelled'> {
  if (isNativeCapacitorEnv()) {
    try {
      await Share.share({
        title: payload.nativeTitle,
        text: payload.nativeText,
        url: payload.shareUrl,
        dialogTitle: `Share: ${payload.nativeTitle}`
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: payload.nativeTitle,
        text: payload.nativeText,
        url: payload.shareUrl
      });
      return 'shared';
    } catch (err: any) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  const copied = await copyShareUrl(payload.shareUrl);
  return copied ? 'copied' : 'cancelled';
}

export async function fetchPublicProfileById(identifier: string): Promise<PublicProfileSummary | null> {
  try {
    const res = await fetch(`${API_BASE}/users/${encodeURIComponent(identifier)}/public`);
    if (!res.ok) return null;
    const data = await res.json();
    return data?.success && data?.profile ? (data.profile as PublicProfileSummary) : null;
  } catch {
    return null;
  }
}
