import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Bookmark,
  Plus,
  ArrowLeft,
  Edit3,
  ExternalLink,
  RefreshCw,
  CreditCard,
  AlertTriangle,
  Sparkles,
  Calendar,
  X,
  IndianRupee
} from 'lucide-react';
import type { User } from '../../types';
import type { AdvertisementPackage, MarketplaceProperty } from '../../types/marketplace';
import {
  getStoredProperties,
  fetchMyRealEstateAds,
  fetchActiveAdPackages,
  initiateMyAdPayment,
  requestMyAdRenewal
} from '../../services/marketplaceService';

interface RealEstateProfileScreenProps {
  user: User;
  onOpenPostProperty: () => void;
  onBackToMain?: () => void;
  onSelectProperty?: (prop: MarketplaceProperty) => void;
  onEditProperty?: (prop: MarketplaceProperty) => void;
}

const PAYMENT_STATUS_LABELS: Record<string, { label: string; bg: string; color: string }> = {
  PAYMENT_PENDING: { label: 'Payment Pending', bg: '#fef3c7', color: '#92400e' },
  PAYMENT_INITIATED: { label: 'Payment Initiated', bg: '#e0f2fe', color: '#0369a1' },
  PAYMENT_SUCCESSFUL: { label: 'Payment Successful', bg: '#dcfce7', color: '#166534' },
  PAYMENT_FAILED: { label: 'Payment Failed', bg: '#fee2e2', color: '#b91c1c' },
  PAYMENT_VERIFIED: { label: 'Payment Verified by Admin', bg: '#ecfdf5', color: '#059669' }
};

const APPROVAL_STATUS_LABELS: Record<string, { label: string; bg: string; color: string }> = {
  PENDING_APPROVAL: { label: 'Pending Approval', bg: '#fef3c7', color: '#92400e' },
  APPROVED: { label: 'Approved', bg: '#dbeafe', color: '#1d4ed8' },
  PAYMENT_PENDING: { label: 'Payment Pending', bg: '#ffedd5', color: '#c2410c' },
  ACTIVE: { label: 'Active', bg: '#ecfdf5', color: '#059669' },
  EXPIRED: { label: 'Expired', bg: '#f1f5f9', color: '#475569' },
  REJECTED: { label: 'Rejected', bg: '#fee2e2', color: '#b91c1c' },
  DISABLED: { label: 'Disabled', bg: '#f1f5f9', color: '#64748b' }
};

function fmtDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const RealEstateProfileScreen: React.FC<RealEstateProfileScreenProps> = ({
  user,
  onOpenPostProperty,
  onBackToMain,
  onSelectProperty,
  onEditProperty
}) => {
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'active' | 'expired' | 'saved'>('all');
  const [myAds, setMyAds] = useState<MarketplaceProperty[]>([]);
  const [expiryNotifications, setExpiryNotifications] = useState<any[]>([]);
  const [packages, setPackages] = useState<AdvertisementPackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Payment / View Payment Details Modal state
  const [paymentModalAd, setPaymentModalAd] = useState<MarketplaceProperty | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Razorpay' | 'Bank Transfer' | 'Card' | 'Offline'>('UPI');
  const [transactionRef, setTransactionRef] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [paymentSubmitting, setPaymentSubmitting] = useState(false);
  const [paymentFeedback, setPaymentFeedback] = useState('');

  // Renew / Extend Modal state
  const [renewModalAd, setRenewModalAd] = useState<MarketplaceProperty | null>(null);
  const [selectedRenewPkgId, setSelectedRenewPkgId] = useState('');
  const [renewNotes, setRenewNotes] = useState('');
  const [renewSubmitting, setRenewSubmitting] = useState(false);

  const savedProperties = getStoredProperties().filter((p) => p.isSaved);

  const loadMyAds = useCallback(async () => {
    setIsLoading(true);
    try {
      const [myData, pkgList] = await Promise.all([fetchMyRealEstateAds(), fetchActiveAdPackages()]);
      setMyAds(myData.ads || []);
      setExpiryNotifications(myData.notifications || []);
      setPackages(pkgList || []);
    } catch (err) {
      console.warn('[RealEstateProfileScreen] Load ads warning:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMyAds();
    const handler = () => loadMyAds();
    window.addEventListener('my_real_estate_ads_updated', handler);
    return () => window.removeEventListener('my_real_estate_ads_updated', handler);
  }, [loadMyAds]);

  const pendingAds = myAds.filter((a) =>
    ['PENDING_APPROVAL', 'APPROVED', 'PAYMENT_PENDING'].includes(String(a.approvalStatus || '').toUpperCase())
  );
  const activeAds = myAds.filter((a) => a.approvalStatus === 'ACTIVE' && a.isActive);
  const expiredAds = myAds.filter(
    (a) => a.approvalStatus === 'EXPIRED' || a.approvalStatus === 'REJECTED' || a.approvalStatus === 'DISABLED'
  );

  const displayedAds =
    activeTab === 'pending'
      ? pendingAds
      : activeTab === 'active'
        ? activeAds
        : activeTab === 'expired'
          ? expiredAds
          : myAds;

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalAd) return;
    setPaymentSubmitting(true);
    setPaymentFeedback('');
    try {
      const res = await initiateMyAdPayment(paymentModalAd.id, {
        paymentMethod,
        transactionId: transactionRef.trim() || undefined,
        notes: paymentNotes.trim() || undefined
      });
      if (res.success) {
        setPaymentFeedback(
          res.message || 'Payment initiated. Your advertisement will activate once verified by Admin.'
        );
        setTransactionRef('');
        setPaymentNotes('');
        await loadMyAds();
      } else {
        setPaymentFeedback(res.error || 'Could not initiate payment.');
      }
    } catch (err: any) {
      setPaymentFeedback(err?.message || 'Payment initiation failed.');
    } finally {
      setPaymentSubmitting(false);
    }
  };

  const handleSubmitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewModalAd) return;
    setRenewSubmitting(true);
    try {
      const res = await requestMyAdRenewal(renewModalAd.id, {
        packageId: selectedRenewPkgId || undefined,
        notes: renewNotes.trim() || undefined
      });
      if (res.success) {
        alert(res.message || 'Renewal/Extension request submitted for admin review.');
        setRenewModalAd(null);
        setRenewNotes('');
        await loadMyAds();
      } else {
        alert(res.error || 'Failed to submit renewal request');
      }
    } finally {
      setRenewSubmitting(false);
    }
  };

  return (
    <div className="realestate-profile-screen" style={{ padding: '16px 16px 84px', background: '#f8fafc', minHeight: '100%' }}>
      {/* Top Header Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {onBackToMain && (
            <button
              onClick={onBackToMain}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 10px',
                borderRadius: '8px',
                background: '#ffffff',
                border: '1px solid #e2e8f0',
                color: '#475569',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <ArrowLeft size={14} />
              <span>Back</span>
            </button>
          )}
          <h2 style={{ fontSize: '17px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
            My Real Estate Advertisements
          </h2>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <button
            type="button"
            onClick={loadMyAds}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 10px',
              borderRadius: '9999px',
              background: '#ffffff',
              border: '1px solid #cbd5e1',
              color: '#334155',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={12} />
            <span>Refresh</span>
          </button>
          <button
            onClick={onOpenPostProperty}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: '6px 12px',
              borderRadius: '9999px',
              background: 'linear-gradient(135deg, #ea580c 0%, #f97316 100%)',
              color: '#ffffff',
              border: 'none',
              fontSize: '11.5px',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(234, 88, 12, 0.3)'
            }}
          >
            <Plus size={14} strokeWidth={2.6} />
            <span>Post Property Ad</span>
          </button>
        </div>
      </div>

      {/* User Identity Card */}
      <div
        style={{
          background: '#ffffff',
          borderRadius: '16px',
          padding: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
          marginBottom: '14px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ position: 'relative' }}>
            <img
              src={user.avatar || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=200&q=80'}
              alt={user.displayName || user.handle}
              style={{ width: '54px', height: '54px', borderRadius: '50%', objectFit: 'cover', border: '2.5px solid #ea580c' }}
            />
            <div style={{ position: 'absolute', bottom: 0, right: 0, background: '#10b981', borderRadius: '50%', width: '16px', height: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #ffffff' }}>
              <ShieldCheck size={10} color="#ffffff" strokeWidth={3} />
            </div>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>
              {user.displayName || user.handle || 'Property Owner'}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px', color: '#64748b', fontSize: '11.5px' }}>
              <MapPin size={11} color="#ea580c" />
              <span>{user.homeLocation?.neighborhood || user.homeLocation?.placeName || 'Chennai, Tamil Nadu'}</span>
              {user.phone && <span>• {user.phone}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Expiry Notifications */}
      {expiryNotifications.length > 0 && (
        <div style={{ marginBottom: '14px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {expiryNotifications.slice(0, 2).map((n) => (
            <div
              key={n.id}
              style={{
                padding: '10px 12px',
                borderRadius: '10px',
                background: '#fff7ed',
                border: '1px solid #fed7aa',
                color: '#9a3412',
                fontSize: '12px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}
            >
              <AlertTriangle size={16} color="#ea580c" style={{ flexShrink: 0 }} />
              <span>{n.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Metrics Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '14px' }}>
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '10px 6px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '17px', fontWeight: 800, color: '#ea580c' }}>{myAds.length}</span>
          <p style={{ margin: '2px 0 0', fontSize: '10px', color: '#64748b', fontWeight: 600 }}>Submitted</p>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '10px 6px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '17px', fontWeight: 800, color: '#d97706' }}>{pendingAds.length}</span>
          <p style={{ margin: '2px 0 0', fontSize: '10px', color: '#64748b', fontWeight: 600 }}>In Review / Pay</p>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '10px 6px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '17px', fontWeight: 800, color: '#10b981' }}>{activeAds.length}</span>
          <p style={{ margin: '2px 0 0', fontSize: '10px', color: '#64748b', fontWeight: 600 }}>Active Live</p>
        </div>
        <div style={{ background: '#ffffff', borderRadius: '12px', padding: '10px 6px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
          <span style={{ fontSize: '17px', fontWeight: 800, color: '#64748b' }}>{expiredAds.length}</span>
          <p style={{ margin: '2px 0 0', fontSize: '10px', color: '#64748b', fontWeight: 600 }}>Expired / Closed</p>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '4px', background: '#e2e8f0', padding: '3px', borderRadius: '10px', marginBottom: '14px', overflowX: 'auto' }}>
        {[
          { id: 'all', label: `All (${myAds.length})` },
          { id: 'pending', label: `Pending/Pay (${pendingAds.length})` },
          { id: 'active', label: `Active (${activeAds.length})` },
          { id: 'expired', label: `Expired (${expiredAds.length})` },
          { id: 'saved', label: `Saved (${savedProperties.length})` }
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id as any)}
            style={{
              flex: 1,
              padding: '6px 8px',
              borderRadius: '8px',
              border: 'none',
              background: activeTab === t.id ? '#ffffff' : 'transparent',
              color: activeTab === t.id ? '#0f172a' : '#64748b',
              fontWeight: 700,
              fontSize: '11px',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
        {activeTab === 'saved' ? (
          savedProperties.length === 0 ? (
            <div style={{ background: '#ffffff', borderRadius: '12px', padding: '24px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
              <Bookmark size={28} color="#94a3b8" style={{ margin: '0 auto 6px' }} />
              <p style={{ margin: 0, fontSize: '12px', color: '#64748b' }}>No saved properties yet.</p>
            </div>
          ) : (
            savedProperties.map((prop) => (
              <div
                key={prop.id}
                onClick={() => onSelectProperty?.(prop)}
                style={{ background: '#ffffff', borderRadius: '12px', padding: '12px', border: '1px solid #e2e8f0', display: 'flex', gap: '12px', cursor: 'pointer' }}
              >
                <img
                  src={prop.images[0] || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80'}
                  alt={prop.title}
                  style={{ width: '76px', height: '76px', borderRadius: '8px', objectFit: 'cover' }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: '14px', fontWeight: 800, color: '#ea580c' }}>{prop.price}</div>
                  <h4 style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', margin: '2px 0' }}>{prop.title}</h4>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>{prop.location}</div>
                </div>
              </div>
            ))
          )
        ) : isLoading ? (
          <div style={{ background: '#ffffff', borderRadius: '12px', padding: '32px', textAlign: 'center', border: '1px solid #e2e8f0', color: '#64748b', fontSize: '12.5px' }}>
            Loading your Real Estate advertisements...
          </div>
        ) : displayedAds.length === 0 ? (
          <div style={{ background: '#ffffff', borderRadius: '14px', padding: '28px 18px', textAlign: 'center', border: '1px solid #e2e8f0' }}>
            <p style={{ margin: '0 0 10px', fontSize: '13px', fontWeight: 700, color: '#334155' }}>
              No Real Estate advertisements found in this view.
            </p>
            <button
              onClick={onOpenPostProperty}
              style={{ padding: '8px 16px', borderRadius: '999px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
            >
              + Post Property Advertisement
            </button>
          </div>
        ) : (
          displayedAds.map((ad) => {
            const apStyle = APPROVAL_STATUS_LABELS[ad.approvalStatus || 'PENDING_APPROVAL'] || APPROVAL_STATUS_LABELS.PENDING_APPROVAL;
            const payStyle = PAYMENT_STATUS_LABELS[ad.paymentStatus || 'PAYMENT_PENDING'] || PAYMENT_STATUS_LABELS.PAYMENT_PENDING;
            const isExpired = ad.approvalStatus === 'EXPIRED';
            const canPay =
              ad.adPrice !== null &&
              ad.adPrice !== undefined &&
              ad.paymentStatus !== 'PAYMENT_VERIFIED' &&
              ad.approvalStatus !== 'REJECTED' &&
              ad.approvalStatus !== 'EXPIRED';

            return (
              <div
                key={ad.id}
                style={{
                  background: '#ffffff',
                  borderRadius: '14px',
                  padding: '14px',
                  border: ad.isFeatured ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.03)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px'
                }}
              >
                {/* Expired Required Notice */}
                {isExpired && (
                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '12px', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <AlertTriangle size={15} />
                    <span>Your advertisement has expired. Renew your advertisement to display it again.</span>
                  </div>
                )}

                {ad.approvalStatus === 'REJECTED' && ad.rejectionReason && (
                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '11.5px' }}>
                    <strong>Rejected Reason:</strong> {ad.rejectionReason}
                  </div>
                )}

                {/* Top row: Thumb + Title + Status badges */}
                <div style={{ display: 'flex', gap: '12px' }}>
                  <img
                    src={ad.images?.[0] || 'https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80'}
                    alt={ad.title}
                    style={{ width: '78px', height: '78px', borderRadius: '10px', objectFit: 'cover', flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                      <span style={{ fontSize: '10px', fontFamily: 'monospace', color: '#64748b', background: '#f1f5f9', padding: '2px 6px', borderRadius: '4px' }}>
                        ID: {ad.id}
                      </span>
                      <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '10px', fontWeight: 800, background: ad.listingType === 'Lease' || ad.listingType === 'Rent' ? '#e0f2fe' : '#fff7ed', color: ad.listingType === 'Lease' || ad.listingType === 'Rent' ? '#0369a1' : '#ea580c', padding: '2px 7px', borderRadius: '6px' }}>
                          {ad.listingType === 'Rent' ? 'Lease' : ad.listingType === 'Buy' ? 'Sell' : ad.listingType}
                        </span>
                        {ad.isFeatured && (
                          <span style={{ fontSize: '10px', fontWeight: 800, background: '#fef3c7', color: '#b45309', padding: '2px 7px', borderRadius: '6px' }}>
                            ★ Featured
                          </span>
                        )}
                        <span style={{ fontSize: '10px', fontWeight: 800, background: apStyle.bg, color: apStyle.color, padding: '2px 7px', borderRadius: '6px' }}>
                          {apStyle.label}
                        </span>
                      </div>
                    </div>

                    <h4 style={{ fontSize: '13.5px', fontWeight: 800, color: '#0f172a', margin: '4px 0 2px' }}>
                      {ad.title}
                    </h4>
                    <div style={{ fontSize: '12px', fontWeight: 700, color: '#ea580c' }}>
                      {ad.price} <span style={{ color: '#64748b', fontWeight: 500 }}>• {ad.location}</span>
                    </div>
                  </div>
                </div>

                {/* Package, Payment & Timeline Details Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px', background: '#f8fafc', padding: '10px', borderRadius: '10px', fontSize: '11px', border: '1px solid #f1f5f9' }}>
                  <div>
                    <div style={{ color: '#64748b' }}>Package</div>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>
                      {ad.packageName ? `${ad.packageName} (${ad.durationDays || 0}d)` : 'Awaiting Admin'}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>Advertisement Price</div>
                    <div style={{ fontWeight: 800, color: '#0f172a' }}>
                      {ad.adPrice !== null && ad.adPrice !== undefined ? `₹${ad.adPrice}` : 'Set by Admin'}
                    </div>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>Payment Status</div>
                    <span style={{ display: 'inline-block', marginTop: '1px', fontSize: '10px', fontWeight: 700, padding: '1px 6px', borderRadius: '4px', background: payStyle.bg, color: payStyle.color }}>
                      {payStyle.label}
                    </span>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>Activation Date</div>
                    <div style={{ fontWeight: 700, color: '#0f172a' }}>{fmtDate(ad.activatedAt)}</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>Expiry Date</div>
                    <div style={{ fontWeight: 700, color: isExpired ? '#dc2626' : '#0f172a' }}>{fmtDate(ad.expiresAt)}</div>
                  </div>
                  <div>
                    <div style={{ color: '#64748b' }}>Remaining Days</div>
                    <div style={{ fontWeight: 800, color: ad.remainingDays && ad.remainingDays > 0 ? '#059669' : '#64748b' }}>
                      {ad.remainingDays !== null && ad.remainingDays !== undefined ? `${ad.remainingDays} days` : '—'}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => onSelectProperty?.(ad)}
                    style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <ExternalLink size={12} /> View Advertisement
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditProperty?.(ad)}
                    title="Editing resubmits the ad for admin reapproval"
                    style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Edit3 size={12} /> Edit
                  </button>

                  {canPay && (
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentFeedback('');
                        setPaymentModalAd(ad);
                      }}
                      style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <CreditCard size={12} /> Pay ₹{ad.adPrice}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setPaymentFeedback('');
                      setPaymentModalAd(ad);
                    }}
                    style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <IndianRupee size={12} /> View Payment Details
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRenewPkgId(ad.packageId || packages[0]?.id || '');
                      setRenewNotes('');
                      setRenewModalAd(ad);
                    }}
                    style={{
                      padding: '6px 11px',
                      borderRadius: '8px',
                      border: 'none',
                      background: isExpired ? '#dc2626' : '#0284c7',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <Calendar size={12} /> {isExpired ? 'Renew Advertisement' : 'Request Extension'}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* PAYMENT & DETAILS MODAL */}
      {paymentModalAd && (
        <div
          onClick={() => setPaymentModalAd(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: '16px', maxWidth: '460px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '18px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                Advertisement Payment Details
              </h3>
              <button onClick={() => setPaymentModalAd(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={15} />
              </button>
            </div>

            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '12px', fontSize: '12px', display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
              <div><strong>Advertisement ID:</strong> <code>{paymentModalAd.id}</code></div>
              <div><strong>Property:</strong> {paymentModalAd.title}</div>
              <div><strong>Selected Package:</strong> {paymentModalAd.packageName || 'Awaiting Admin Selection'}</div>
              <div><strong>Duration:</strong> {paymentModalAd.durationDays ? `${paymentModalAd.durationDays} Days` : 'Set by Admin'}</div>
              <div><strong>Amount to be Paid:</strong> {paymentModalAd.adPrice !== null && paymentModalAd.adPrice !== undefined ? `₹${paymentModalAd.adPrice}` : 'Pending Admin Pricing'}</div>
              <div><strong>Payment Status:</strong> {PAYMENT_STATUS_LABELS[paymentModalAd.paymentStatus || 'PAYMENT_PENDING']?.label || paymentModalAd.paymentStatus}</div>
            </div>

            {paymentModalAd.adPrice !== null && paymentModalAd.adPrice !== undefined && paymentModalAd.paymentStatus !== 'PAYMENT_VERIFIED' && paymentModalAd.approvalStatus !== 'REJECTED' && (
              <form onSubmit={handleSubmitPayment} style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '14px' }}>
                <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>
                  Initiate Payment (Verified by Admin before Activation)
                </div>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as any)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                >
                  <option value="UPI">UPI / Google Pay / PhonePe</option>
                  <option value="Razorpay">Online Payment Gateway</option>
                  <option value="Bank Transfer">Bank Transfer (NEFT/IMPS)</option>
                  <option value="Card">Debit / Credit Card</option>
                  <option value="Offline">Offline Cash / Office Payment</option>
                </select>
                <input
                  type="text"
                  placeholder="Transaction / UPI Reference ID (optional for offline)"
                  value={transactionRef}
                  onChange={(e) => setTransactionRef(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                />
                <input
                  type="text"
                  placeholder="Payment note (optional)"
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                />
                {paymentFeedback && (
                  <div style={{ padding: '8px 10px', borderRadius: '8px', background: '#ecfdf5', color: '#065f46', fontSize: '11.5px', fontWeight: 600 }}>
                    {paymentFeedback}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={paymentSubmitting}
                  style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  {paymentSubmitting ? 'Submitting Payment...' : `Submit ₹${paymentModalAd.adPrice} Payment for Verification`}
                </button>
              </form>
            )}

            {/* Recorded Payment History */}
            <div>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>Payment History</div>
              {(!paymentModalAd.payments || paymentModalAd.payments.length === 0) ? (
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>No payment transactions recorded yet.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  {paymentModalAd.payments.map((pay) => (
                    <div key={pay.id} style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #e2e8f0', fontSize: '11.5px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                        <span>₹{pay.amount} • {pay.payment_method}</span>
                        <span>{PAYMENT_STATUS_LABELS[pay.payment_status]?.label || pay.payment_status}</span>
                      </div>
                      {pay.transaction_id && <div style={{ color: '#64748b', marginTop: '2px' }}>Ref: {pay.transaction_id}</div>}
                      <div style={{ color: '#94a3b8', marginTop: '2px' }}>{fmtDate(pay.verified_at || pay.payment_date || pay.created_at)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* RENEW / EXTENSION REQUEST MODAL */}
      {renewModalAd && (
        <div
          onClick={() => setRenewModalAd(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.55)', zIndex: 90, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: '16px', maxWidth: '440px', width: '100%', padding: '18px', boxShadow: '0 20px 40px rgba(0,0,0,0.2)' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
                {renewModalAd.approvalStatus === 'EXPIRED' ? 'Renew Expired Advertisement' : 'Request Advertisement Extension'}
              </h3>
              <button onClick={() => setRenewModalAd(null)} style={{ border: 'none', background: '#f1f5f9', borderRadius: '50%', width: '28px', height: '28px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <X size={15} />
              </button>
            </div>
            <p style={{ fontSize: '12px', color: '#475569', margin: '0 0 12px', lineHeight: 1.4 }}>
              Renewal & extensions follow Admin package pricing and approval. Choose a preferred package below:
            </p>
            <form onSubmit={handleSubmitRenewal} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <select
                value={selectedRenewPkgId}
                onChange={(e) => setSelectedRenewPkgId(e.target.value)}
                style={{ width: '100%', padding: '9px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
              >
                <option value="">Let Admin Select Package</option>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.packageName} — {pkg.durationDays} Days — ₹{pkg.price} {pkg.isFeatured ? '(Featured)' : ''}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                placeholder="Notes for Admin (optional)"
                value={renewNotes}
                onChange={(e) => setRenewNotes(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
              />
              <button
                type="submit"
                disabled={renewSubmitting}
                style={{ padding: '10px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
              >
                {renewSubmitting ? 'Submitting...' : 'Submit Renewal / Extension Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
