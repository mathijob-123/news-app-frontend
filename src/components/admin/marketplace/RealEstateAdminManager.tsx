import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  Search,
  Eye,
  CheckCircle,
  XCircle,
  Trash2,
  MapPin,
  Phone,
  Mail,
  RefreshCw,
  Edit3,
  CreditCard,
  Clock,
  Calendar,
  Sparkles,
  Plus,
  X,
  BarChart3,
  Package,
  Home,
  Ban,
  Check,
  History
} from 'lucide-react';
import {
  marketplaceAdminService,
  type AdminProperty,
  type AdvertisementPackage,
  type AdvertisementAuditLog,
  type AdvertisementPaymentRecord
} from '../../../services/marketplaceAdminService';
import { RealEstatePackagesPanel, RealEstateReportsPanel } from './RealEstatePackagesAndReports';

interface RealEstateAdminManagerProps {
  properties: AdminProperty[];
  onRefresh: () => void;
  onUpdateStatus: (id: string, status: AdminProperty['status'], notes?: string, reason?: string) => Promise<void>;
  onToggleVerify: (id: string, current: boolean) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  canModerate: boolean;
  canDelete: boolean;
}

type AdminQueueTab =
  | 'all'
  | 'pending_approval'
  | 'approved'
  | 'payment_pending'
  | 'active'
  | 'expired'
  | 'rejected';

function fmtDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function getTabKey(p: AdminProperty): AdminQueueTab {
  const ap = String(p.approvalStatus || '').toUpperCase();
  const pay = String(p.paymentStatus || '').toUpperCase();
  if (ap === 'EXPIRED' || p.status === 'expired') return 'expired';
  if (ap === 'REJECTED' || ap === 'DISABLED' || p.status === 'rejected' || p.status === 'disabled') return 'rejected';
  if (ap === 'ACTIVE' && p.isActive) return 'active';
  if (ap === 'PAYMENT_PENDING' || (ap === 'APPROVED' && pay !== 'PAYMENT_VERIFIED') || pay === 'PAYMENT_INITIATED') {
    return 'payment_pending';
  }
  if (ap === 'APPROVED') return 'approved';
  return 'pending_approval';
}

export const RealEstateAdminManager: React.FC<RealEstateAdminManagerProps> = ({
  properties,
  onRefresh,
  onDelete,
  canModerate,
  canDelete
}) => {
  const [adminView, setAdminView] = useState<'ads' | 'packages' | 'reports'>('ads');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<AdminQueueTab>('all');
  const [listingTypeFilter, setListingTypeFilter] = useState<string>('all');
  const [packages, setPackages] = useState<AdvertisementPackage[]>([]);
  const [selectedProperty, setSelectedProperty] = useState<AdminProperty | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Selected Property Edit Form State
  const [editForm, setEditForm] = useState<Record<string, any>>({});
  const [newPhotoInput, setNewPhotoInput] = useState('');
  const [newVideoInput, setNewVideoInput] = useState('');

  // Pricing / Approval Form State
  const [selectedPackageId, setSelectedPackageId] = useState('');
  const [customAdPrice, setCustomAdPrice] = useState('');
  const [customDurationDays, setCustomDurationDays] = useState('');
  const [customFeatured, setCustomFeatured] = useState(false);
  const [adminNotesInput, setAdminNotesInput] = useState('');

  // Offline / Manual Payment Verification State
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('UPI');
  const [payDate, setPayDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [payTxRef, setPayTxRef] = useState('');
  const [payNotes, setPayNotes] = useState('');
  const [activateOnVerify, setActivateOnVerify] = useState(true);

  // Extension State
  const [extendDays, setExtendDays] = useState('3');
  const [extendNotes, setExtendNotes] = useState('');

  // Audit logs & payments for inspected ad
  const [auditLogs, setAuditLogs] = useState<AdvertisementAuditLog[]>([]);
  const [adPayments, setAdPayments] = useState<AdvertisementPaymentRecord[]>([]);

  const loadPackages = useCallback(async () => {
    try {
      const list = await marketplaceAdminService.getAdPackages();
      setPackages(list || []);
    } catch {}
  }, []);

  useEffect(() => {
    loadPackages();
  }, [loadPackages]);

  const openManageModal = async (prop: AdminProperty, startInEdit = false) => {
    setSelectedProperty(prop);
    setIsEditMode(startInEdit);
    setEditForm({
      title: prop.title || '',
      description: prop.description || '',
      listingType: prop.listingType || 'Sell',
      propertyCategory: prop.propertyCategory || 'Residential',
      propertyType: prop.propertyType || 'Apartment',
      price: prop.price || '',
      location: prop.location || '',
      address: prop.address || prop.location || '',
      areaSqFt: prop.areaSqFt || 0,
      bedrooms: prop.bedrooms || 0,
      bathrooms: prop.bathrooms || 0,
      floor: prop.floor || '',
      furnishing: prop.furnishing || 'Semi-Furnished',
      contactName: prop.contactName || prop.owner?.name || '',
      contactNumber: prop.contactNumber || prop.owner?.phone || '',
      whatsappNumber: prop.whatsappNumber || prop.owner?.whatsapp || '',
      email: prop.email || '',
      images: [...(prop.images && prop.images.length > 0 ? prop.images : prop.photos || [])],
      videos: [...(prop.videos || [])]
    });
    setSelectedPackageId(prop.packageId || prop.renewalPackageId || packages.find((p) => p.status === 'ACTIVE')?.id || '');
    const defaultPkg = packages.find((p) => p.id === (prop.packageId || prop.renewalPackageId || packages.find((pk) => pk.status === 'ACTIVE')?.id));
    setCustomAdPrice(prop.adPrice !== null && prop.adPrice !== undefined ? String(prop.adPrice) : defaultPkg ? String(defaultPkg.price) : '');
    setCustomDurationDays(prop.durationDays !== null && prop.durationDays !== undefined ? String(prop.durationDays) : defaultPkg ? String(defaultPkg.durationDays) : '');
    setCustomFeatured(Boolean(prop.isFeatured ?? defaultPkg?.isFeatured));
    setAdminNotesInput(prop.adminNotes || '');
    setPayAmount(prop.adPrice !== null && prop.adPrice !== undefined ? String(prop.adPrice) : defaultPkg ? String(defaultPkg.price) : '');
    setPayTxRef('');
    setPayNotes('');
    setExtendDays('3');
    setExtendNotes('');

    try {
      const details = await marketplaceAdminService.getPropertyAuditLogs(prop.id);
      setAuditLogs(details.logs || []);
      setAdPayments(details.payments || prop.payments || []);
    } catch {
      setAuditLogs([]);
      setAdPayments(prop.payments || []);
    }
  };

  const handleSelectPackagePreset = (pkgId: string) => {
    setSelectedPackageId(pkgId);
    const pkg = packages.find((p) => p.id === pkgId);
    if (pkg) {
      setCustomAdPrice(String(pkg.price));
      setCustomDurationDays(String(pkg.durationDays));
      setCustomFeatured(Boolean(pkg.isFeatured));
      setPayAmount(String(pkg.price));
    }
  };

  const tabCounts = useMemo(() => {
    const counts = {
      all: properties.length,
      pending_approval: 0,
      approved: 0,
      payment_pending: 0,
      active: 0,
      expired: 0,
      rejected: 0
    };
    for (const p of properties) {
      const ap = String(p.approvalStatus || '').toUpperCase();
      const pay = String(p.paymentStatus || '').toUpperCase();
      if (ap === 'PENDING_APPROVAL' || !ap) counts.pending_approval++;
      if (ap === 'APPROVED') counts.approved++;
      if (ap === 'PAYMENT_PENDING' || (ap === 'APPROVED' && pay !== 'PAYMENT_VERIFIED') || pay === 'PAYMENT_INITIATED') {
        counts.payment_pending++;
      }
      if (ap === 'ACTIVE' && p.isActive) counts.active++;
      if (ap === 'EXPIRED' || p.status === 'expired') counts.expired++;
      if (ap === 'REJECTED' || ap === 'DISABLED' || p.status === 'rejected' || p.status === 'disabled') {
        counts.rejected++;
      }
    }
    return counts;
  }, [properties]);

  const filteredProperties = useMemo(() => {
    return properties.filter((p) => {
      if (activeTab !== 'all') {
        const ap = String(p.approvalStatus || '').toUpperCase();
        const pay = String(p.paymentStatus || '').toUpperCase();
        if (activeTab === 'pending_approval' && ap !== 'PENDING_APPROVAL' && ap) return false;
        if (activeTab === 'approved' && ap !== 'APPROVED') return false;
        if (
          activeTab === 'payment_pending' &&
          ap !== 'PAYMENT_PENDING' &&
          !(ap === 'APPROVED' && pay !== 'PAYMENT_VERIFIED') &&
          pay !== 'PAYMENT_INITIATED'
        ) {
          return false;
        }
        if (activeTab === 'active' && !(ap === 'ACTIVE' && p.isActive)) return false;
        if (activeTab === 'expired' && ap !== 'EXPIRED' && p.status !== 'expired') return false;
        if (activeTab === 'rejected' && ap !== 'REJECTED' && ap !== 'DISABLED' && p.status !== 'rejected' && p.status !== 'disabled') {
          return false;
        }
      }
      if (listingTypeFilter !== 'all') {
        const lt = String(p.listingType || '').toLowerCase();
        if (listingTypeFilter === 'Sell' && lt !== 'sell' && lt !== 'buy') return false;
        if (listingTypeFilter === 'Rent' && lt !== 'rent') return false;
        if (listingTypeFilter === 'Lease' && lt !== 'lease') return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          p.id.toLowerCase().includes(q) ||
          p.title.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          (p.contactName && p.contactName.toLowerCase().includes(q)) ||
          (p.contactNumber && p.contactNumber.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [properties, activeTab, listingTypeFilter, searchQuery]);

  const syncSelectedAfterAction = async (updated?: AdminProperty | null) => {
    onRefresh();
    if (updated) {
      await openManageModal(updated, false);
    }
  };

  const handleSaveAdEdits = async () => {
    if (!selectedProperty) return;
    setActionBusy(true);
    try {
      const updated = await marketplaceAdminService.updateProperty(selectedProperty.id, {
        title: editForm.title,
        description: editForm.description,
        listingType: editForm.listingType,
        propertyCategory: editForm.propertyCategory,
        propertyType: editForm.propertyType,
        price: editForm.price,
        location: editForm.location,
        address: editForm.address,
        areaSqFt: Number(editForm.areaSqFt) || 0,
        bedrooms: Number(editForm.bedrooms) || 0,
        bathrooms: Number(editForm.bathrooms) || 0,
        floor: editForm.floor,
        furnishing: editForm.furnishing,
        contactName: editForm.contactName,
        contactNumber: editForm.contactNumber,
        whatsappNumber: editForm.whatsappNumber,
        email: editForm.email,
        photos: editForm.images,
        images: editForm.images,
        videos: editForm.videos,
        packageId: selectedPackageId || undefined,
        adPrice: customAdPrice ? Number(customAdPrice) : undefined,
        durationDays: customDurationDays ? Number(customDurationDays) : undefined,
        isFeatured: customFeatured,
        adminNotes: adminNotesInput
      });
      await syncSelectedAfterAction(updated);
      alert('Advertisement details updated and logged to audit trail.');
    } catch (err: any) {
      alert(err?.message || 'Failed to save advertisement changes.');
    } finally {
      setActionBusy(false);
    }
  };

  const handleApproveAd = async () => {
    if (!selectedProperty) return;
    setActionBusy(true);
    try {
      const res = await marketplaceAdminService.approveProperty(selectedProperty.id, {
        packageId: selectedPackageId || undefined,
        adPrice: customAdPrice ? Number(customAdPrice) : undefined,
        durationDays: customDurationDays ? Number(customDurationDays) : undefined,
        isFeatured: customFeatured,
        adminNotes: adminNotesInput
      });
      if (!res.success) {
        alert(res.error || 'Approval failed');
      } else {
        await syncSelectedAfterAction(res.property);
        alert(res.message || 'Advertisement approved.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleVerifyPayment = async () => {
    if (!selectedProperty) return;
    setActionBusy(true);
    try {
      const res = await marketplaceAdminService.verifyPropertyPayment(selectedProperty.id, {
        amount: payAmount ? Number(payAmount) : undefined,
        paymentMethod: payMethod,
        transactionId: payTxRef.trim() || undefined,
        paymentDate: payDate ? new Date(payDate).toISOString() : undefined,
        notes: payNotes.trim() || undefined,
        activateNow: activateOnVerify
      });
      if (!res.success) {
        alert(res.error || 'Payment verification failed');
      } else {
        await syncSelectedAfterAction(res.property);
        alert(activateOnVerify ? 'Payment verified & advertisement activated!' : 'Payment verified successfully.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleActivateAd = async () => {
    if (!selectedProperty) return;
    setActionBusy(true);
    try {
      const res = await marketplaceAdminService.activateProperty(selectedProperty.id, {
        durationDays: customDurationDays ? Number(customDurationDays) : undefined
      });
      if (!res.success) {
        alert(res.error || 'Activation blocked.');
      } else {
        await syncSelectedAfterAction(res.property);
        alert('Advertisement is now ACTIVE in public Marketplace.');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleDisableAd = async () => {
    if (!selectedProperty) return;
    const reason = window.prompt('Enter reason to disable this advertisement:', selectedProperty.disabledReason || 'Temporarily disabled by Admin');
    if (reason === null) return;
    setActionBusy(true);
    try {
      const res = await marketplaceAdminService.disableProperty(selectedProperty.id, reason);
      if (res.success) await syncSelectedAfterAction(res.property);
      else alert(res.error || 'Failed to disable');
    } finally {
      setActionBusy(false);
    }
  };

  const handleRejectAd = async () => {
    if (!selectedProperty) return;
    const reason = window.prompt('Enter rejection reason (visible to owner):', selectedProperty.rejectionReason || 'Incomplete property information');
    if (!reason) return;
    setActionBusy(true);
    try {
      const res = await marketplaceAdminService.rejectProperty(selectedProperty.id, reason);
      if (res.success) await syncSelectedAfterAction(res.property);
      else alert(res.error || 'Failed to reject');
    } finally {
      setActionBusy(false);
    }
  };

  const handleExtendAd = async () => {
    if (!selectedProperty) return;
    const days = parseInt(extendDays, 10);
    if (!days || days <= 0) {
      alert('Enter valid extra days (> 0).');
      return;
    }
    setActionBusy(true);
    try {
      const res = await marketplaceAdminService.extendProperty(selectedProperty.id, {
        extraDays: days,
        notes: extendNotes.trim() || undefined
      });
      if (res.success) {
        await syncSelectedAfterAction(res.property);
        alert(`Advertisement extended by ${days} days. New expiry: ${fmtDateTime(res.expiresAt)}`);
      } else {
        alert(res.error || 'Failed to extend');
      }
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteWithConfirm = async (prop: AdminProperty) => {
    if (!window.confirm(`Permanently delete advertisement "${prop.title}" (${prop.id})? This cannot be undone.`)) {
      return;
    }
    await onDelete(prop.id);
    if (selectedProperty?.id === prop.id) setSelectedProperty(null);
  };

  const handleRunExpirySweep = async () => {
    const res = await marketplaceAdminService.triggerExpireAds();
    alert(`Expiry check complete. ${res.expiredCount || 0} overdue advertisement(s) expired.`);
    onRefresh();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Sub-module Header Navigation: Real Estate Ads | Package Settings | Reports */}
      <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {[
            { id: 'ads', label: 'Real Estate Ads', icon: <Home size={15} /> },
            { id: 'packages', label: 'Advertisement Package Settings', icon: <Package size={15} /> },
            { id: 'reports', label: 'Real Estate Advertisement Reports', icon: <BarChart3 size={15} /> }
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAdminView(item.id as any)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '8px 14px',
                borderRadius: '8px',
                border: adminView === item.id ? '1.5px solid #ea580c' : '1px solid #e2e8f0',
                background: adminView === item.id ? '#fff7ed' : '#ffffff',
                color: adminView === item.id ? '#ea580c' : '#334155',
                fontSize: '12.5px',
                fontWeight: 800,
                cursor: 'pointer'
              }}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleRunExpirySweep}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            background: '#f8fafc',
            color: '#0f172a',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <Clock size={14} color="#ea580c" />
          <span>Run Expiry Check</span>
        </button>
      </div>

      {adminView === 'packages' && (
        <RealEstatePackagesPanel
          packages={packages}
          onPackagesChanged={() => {
            loadPackages();
            onRefresh();
          }}
          canModerate={canModerate}
        />
      )}

      {adminView === 'reports' && <RealEstateReportsPanel />}

      {adminView === 'ads' && (
        <>
          {/* Filter & Search Toolbar + 7 Required Tabs */}
          <div style={{ background: '#ffffff', padding: '16px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ position: 'relative', flex: '1 1 280px' }}>
                <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                <input
                  type="text"
                  placeholder="Search by Advertisement ID, property title, owner name, contact, location..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px 9px 36px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', outline: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <select
                  value={listingTypeFilter}
                  onChange={(e) => setListingTypeFilter(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px', fontWeight: 700, background: '#ffffff' }}
                >
                  <option value="all">All (Sell / Rent / Lease)</option>
                  <option value="Sell">Sell</option>
                  <option value="Rent">Rent</option>
                  <option value="Lease">Lease</option>
                </select>
                <button
                  onClick={onRefresh}
                  style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  <RefreshCw size={14} /> Refresh
                </button>
              </div>
            </div>

            {/* All 7 Required Admin Tabs */}
            <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px' }}>
              {[
                { id: 'all', label: `All Ads (${tabCounts.all})` },
                { id: 'pending_approval', label: `Pending Approval (${tabCounts.pending_approval})` },
                { id: 'approved', label: `Approved Ads (${tabCounts.approved})` },
                { id: 'payment_pending', label: `Payment Pending (${tabCounts.payment_pending})` },
                { id: 'active', label: `Active Ads (${tabCounts.active})` },
                { id: 'expired', label: `Expired Ads (${tabCounts.expired})` },
                { id: 'rejected', label: `Rejected Ads (${tabCounts.rejected})` }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as AdminQueueTab)}
                  style={{
                    padding: '6px 13px',
                    borderRadius: '20px',
                    border: 'none',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: activeTab === tab.id ? '#ea580c' : '#f1f5f9',
                    color: activeTab === tab.id ? '#ffffff' : '#475569',
                    whiteSpace: 'nowrap'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Advertisements Table */}
          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            {filteredProperties.length === 0 ? (
              <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b' }}>
                No Real Estate advertisements found in this tab.
              </div>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                  <thead>
                    <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                      <th style={{ padding: '11px 12px' }}>Ad ID</th>
                      <th style={{ padding: '11px 12px' }}>Property Title</th>
                      <th style={{ padding: '11px 12px' }}>Owner & Contact</th>
                      <th style={{ padding: '11px 12px' }}>Sell / Lease</th>
                      <th style={{ padding: '11px 12px' }}>Location</th>
                      <th style={{ padding: '11px 12px' }}>Submitted</th>
                      <th style={{ padding: '11px 12px' }}>Ad Status</th>
                      <th style={{ padding: '11px 12px' }}>Payment Status</th>
                      <th style={{ padding: '11px 12px' }}>Expiry Date</th>
                      <th style={{ padding: '11px 12px' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProperties.map((prop) => {
                      const ap = prop.approvalStatus || 'PENDING_APPROVAL';
                      const pay = prop.paymentStatus || 'PAYMENT_PENDING';
                      return (
                        <tr key={prop.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px 12px', fontFamily: 'monospace', fontSize: '11px', color: '#475569' }}>
                            {prop.id}
                          </td>
                          <td style={{ padding: '10px 12px', maxWidth: '210px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{prop.title}</div>
                            <div style={{ fontSize: '11px', color: '#ea580c', fontWeight: 700 }}>
                              {prop.price} {prop.packageName && `• ${prop.packageName} (₹${prop.adPrice ?? 0})`}
                            </div>
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ fontWeight: 700, color: '#0f172a' }}>{prop.contactName || prop.owner?.name || 'Owner'}</div>
                            <div style={{ fontSize: '11px', color: '#64748b' }}>{prop.contactNumber || prop.owner?.phone || '—'}</div>
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            <span style={{ padding: '2px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: 700, background: prop.listingType === 'Lease' || prop.listingType === 'Rent' ? '#e0f2fe' : '#fff7ed', color: prop.listingType === 'Lease' || prop.listingType === 'Rent' ? '#0369a1' : '#ea580c' }}>
                              {prop.listingType === 'Buy' ? 'Sell' : prop.listingType}
                            </span>
                            {prop.isFeatured && (
                              <div style={{ fontSize: '10px', fontWeight: 800, color: '#d97706', marginTop: '3px' }}>★ Featured</div>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px', color: '#475569' }}>{prop.location}</td>
                          <td style={{ padding: '10px 12px', color: '#64748b', whiteSpace: 'nowrap' }}>{fmtDateTime(prop.submittedAt || prop.createdAt)}</td>
                          <td style={{ padding: '10px 12px' }}>
                            <span style={{
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '10.5px',
                              fontWeight: 800,
                              background: ap === 'ACTIVE' ? '#dcfce7' : ap === 'REJECTED' ? '#fee2e2' : ap === 'EXPIRED' ? '#f1f5f9' : '#fef3c7',
                              color: ap === 'ACTIVE' ? '#166534' : ap === 'REJECTED' ? '#b91c1c' : ap === 'EXPIRED' ? '#475569' : '#92400e',
                              whiteSpace: 'nowrap'
                            }}>
                              {ap}
                            </span>
                            {prop.renewalRequested && (
                              <div style={{ fontSize: '10px', fontWeight: 700, color: '#0284c7', marginTop: '2px' }}>Renewal Requested</div>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            <span style={{
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '10.5px',
                              fontWeight: 700,
                              background: pay === 'PAYMENT_VERIFIED' ? '#dcfce7' : pay === 'PAYMENT_INITIATED' ? '#e0f2fe' : '#fff7ed',
                              color: pay === 'PAYMENT_VERIFIED' ? '#166534' : pay === 'PAYMENT_INITIATED' ? '#0369a1' : '#c2410c',
                              whiteSpace: 'nowrap'
                            }}>
                              {pay}
                            </span>
                          </td>
                          <td style={{ padding: '10px 12px', color: '#334155', whiteSpace: 'nowrap' }}>
                            {fmtDateTime(prop.expiresAt)}
                            {prop.remainingDays !== null && prop.remainingDays !== undefined && ap === 'ACTIVE' && (
                              <div style={{ fontSize: '10px', color: '#059669', fontWeight: 700 }}>{prop.remainingDays}d left</div>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px' }}>
                            <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                              <button
                                onClick={() => openManageModal(prop, false)}
                                style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                              >
                                <Eye size={12} /> Manage
                              </button>
                              {canModerate && (
                                <button
                                  onClick={() => openManageModal(prop, true)}
                                  style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '11px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '3px' }}
                                >
                                  <Edit3 size={12} /> Edit
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  onClick={() => handleDeleteWithConfirm(prop)}
                                  style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '11px', cursor: 'pointer' }}
                                  title="Delete Advertisement"
                                >
                                  <Trash2 size={12} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* COMPREHENSIVE ADMIN REVIEW / EDIT / PRICING / PAYMENT / EXPIRY MODAL */}
      {selectedProperty && (
        <div
          onClick={() => setSelectedProperty(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.65)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#ffffff', borderRadius: '16px', maxWidth: '860px', width: '100%', maxHeight: '92vh', overflowY: 'auto', padding: '22px', boxShadow: '0 25px 50px rgba(0,0,0,0.25)', display: 'flex', flexDirection: 'column', gap: '16px' }}
          >
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div>
                <div style={{ fontSize: '11px', fontFamily: 'monospace', color: '#64748b' }}>
                  Ad ID: {selectedProperty.id} • Submitted: {fmtDateTime(selectedProperty.submittedAt || selectedProperty.createdAt)}
                </div>
                <h3 style={{ margin: '3px 0', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
                  {selectedProperty.title}
                </h3>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px', fontSize: '11.5px' }}>
                  <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#fff7ed', color: '#ea580c', fontWeight: 800 }}>
                    Status: {selectedProperty.approvalStatus || 'PENDING_APPROVAL'}
                  </span>
                  <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#e0f2fe', color: '#0369a1', fontWeight: 800 }}>
                    Payment: {selectedProperty.paymentStatus || 'PAYMENT_PENDING'}
                  </span>
                  {selectedProperty.expiresAt && (
                    <span style={{ padding: '2px 8px', borderRadius: '6px', background: '#f1f5f9', color: '#334155', fontWeight: 700 }}>
                      Expires: {fmtDateTime(selectedProperty.expiresAt)}
                    </span>
                  )}
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {canModerate && (
                  <button
                    type="button"
                    onClick={() => setIsEditMode(!isEditMode)}
                    style={{ padding: '6px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: isEditMode ? '#fff7ed' : '#f8fafc', color: isEditMode ? '#ea580c' : '#334155', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Edit3 size={13} /> {isEditMode ? 'Preview View' : 'Edit Property & Images'}
                  </button>
                )}
                <button
                  onClick={() => setSelectedProperty(null)}
                  style={{ width: '32px', height: '32px', borderRadius: '50%', border: 'none', background: '#f1f5f9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Section 1: Property Details & Media (View OR Full Admin Edit) */}
            {isEditMode ? (
              <div style={{ background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                  Edit Property Details & Media (Admin Override)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Property Title</label>
                    <input value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Sell / Rent / Lease</label>
                    <select value={editForm.listingType} onChange={(e) => setEditForm({ ...editForm, listingType: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}>
                      <option value="Sell">Sell</option>
                      <option value="Rent">Rent</option>
                      <option value="Lease">Lease</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Property Price</label>
                    <input value={editForm.price} onChange={(e) => setEditForm({ ...editForm, price: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Location</label>
                    <input value={editForm.location} onChange={(e) => setEditForm({ ...editForm, location: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Full Address</label>
                    <input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Area (Sq.Ft)</label>
                    <input type="number" value={editForm.areaSqFt} onChange={(e) => setEditForm({ ...editForm, areaSqFt: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>BHK</label>
                    <input type="number" value={editForm.bedrooms} onChange={(e) => setEditForm({ ...editForm, bedrooms: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Bathrooms</label>
                    <input type="number" value={editForm.bathrooms} onChange={(e) => setEditForm({ ...editForm, bathrooms: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Owner Contact Name</label>
                    <input value={editForm.contactName} onChange={(e) => setEditForm({ ...editForm, contactName: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Owner Phone</label>
                    <input value={editForm.contactNumber} onChange={(e) => setEditForm({ ...editForm, contactNumber: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                  </div>
                </div>
                <div>
                  <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Description</label>
                  <textarea rows={2} value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                </div>
                {/* Edit Images */}
                <div>
                  <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '4px' }}>Property Images ({editForm.images?.length || 0})</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                    {(editForm.images || []).map((img: string, idx: number) => (
                      <div key={idx} style={{ position: 'relative' }}>
                        <img src={img} alt="" style={{ width: '64px', height: '64px', objectFit: 'cover', borderRadius: '8px', border: '1px solid #cbd5e1' }} />
                        <button
                          type="button"
                          onClick={() => setEditForm({ ...editForm, images: editForm.images.filter((_: any, i: number) => i !== idx) })}
                          style={{ position: 'absolute', top: '-6px', right: '-6px', width: '18px', height: '18px', borderRadius: '50%', background: '#dc2626', color: '#fff', border: 'none', fontSize: '10px', cursor: 'pointer' }}
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <input placeholder="Add image URL..." value={newPhotoInput} onChange={(e) => setNewPhotoInput(e.target.value)} style={{ flex: 1, padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }} />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newPhotoInput.trim()) return;
                        setEditForm({ ...editForm, images: [...(editForm.images || []), newPhotoInput.trim()] });
                        setNewPhotoInput('');
                      }}
                      style={{ padding: '6px 12px', borderRadius: '8px', border: 'none', background: '#0f172a', color: '#fff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Add Image
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={actionBusy}
                  onClick={handleSaveAdEdits}
                  style={{ alignSelf: 'flex-start', padding: '9px 16px', borderRadius: '8px', border: 'none', background: '#0284c7', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Save Edited Property Details
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', background: '#f8fafc', padding: '14px', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
                <div>
                  <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', marginBottom: '8px' }}>
                    {(selectedProperty.images?.length ? selectedProperty.images : ['https://images.unsplash.com/photo-1545324418-cc1a3fa10c00?auto=format&fit=crop&w=400&q=80']).map((img, i) => (
                      <img key={i} src={img} alt="" style={{ width: '96px', height: '72px', objectFit: 'cover', borderRadius: '8px', flexShrink: 0 }} />
                    ))}
                  </div>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#ea580c' }}>{selectedProperty.price}</div>
                  <div style={{ fontSize: '12px', color: '#334155', marginTop: '4px' }}>{selectedProperty.description}</div>
                </div>
                <div style={{ fontSize: '12px', color: '#334155', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div><strong>Type:</strong> {selectedProperty.propertyCategory} • {selectedProperty.propertyType}</div>
                  <div><strong>Location:</strong> {selectedProperty.location}</div>
                  {selectedProperty.address && <div><strong>Address:</strong> {selectedProperty.address}</div>}
                  <div><strong>Specs:</strong> {selectedProperty.bedrooms} BHK • {selectedProperty.bathrooms} Baths • {selectedProperty.areaSqFt} Sq.Ft • {selectedProperty.furnishing}</div>
                  <div><strong>Owner:</strong> {selectedProperty.contactName || selectedProperty.owner?.name} ({selectedProperty.sellerType})</div>
                  <div><Phone size={11} style={{ display: 'inline' }} /> {selectedProperty.contactNumber || selectedProperty.owner?.phone || '—'}</div>
                  {selectedProperty.email && <div><Mail size={11} style={{ display: 'inline' }} /> {selectedProperty.email}</div>}
                </div>
              </div>
            )}

            {/* Section 2: Package, Custom Price/Duration & Approval Controls */}
            {canModerate && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                    1. Package, Pricing & Approval Control
                  </div>
                  <div>
                    <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Select Advertisement Package</label>
                    <select
                      value={selectedPackageId}
                      onChange={(e) => handleSelectPackagePreset(e.target.value)}
                      style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}
                    >
                      <option value="">Custom Price / Duration</option>
                      {packages.map((pkg) => (
                        <option key={pkg.id} value={pkg.id}>
                          {pkg.packageName} — {pkg.durationDays}d — ₹{pkg.price} {pkg.isFeatured ? '(Featured)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Fix Price (₹)</label>
                      <input type="number" min={0} value={customAdPrice} onChange={(e) => setCustomAdPrice(e.target.value)} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Duration (Days)</label>
                      <input type="number" min={1} value={customDurationDays} onChange={(e) => setCustomDurationDays(e.target.value)} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#334155', cursor: 'pointer' }}>
                    <input type="checkbox" checked={customFeatured} onChange={(e) => setCustomFeatured(e.target.checked)} />
                    <span>Enable Featured Placement</span>
                  </label>
                  <input
                    placeholder="Admin internal notes (optional)"
                    value={adminNotesInput}
                    onChange={(e) => setAdminNotesInput(e.target.value)}
                    style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                  />
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleApproveAd}
                      style={{ flex: 1, padding: '8px 12px', borderRadius: '8px', border: 'none', background: '#059669', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                    >
                      <CheckCircle size={13} /> Approve & Set Price
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleRejectAd}
                      style={{ padding: '8px 12px', borderRadius: '8px', border: 'none', background: '#dc2626', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px' }}
                    >
                      <XCircle size={13} /> Reject
                    </button>
                  </div>
                </div>

                {/* Section 3: Record & Verify Payment + Activate / Disable / Extend */}
                <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                    2. Record & Verify Payment / Lifecycle Controls
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Payment Amount (₹)</label>
                      <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Payment Method</label>
                      <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }}>
                        <option value="UPI">UPI</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Offline Cash</option>
                        <option value="Card">Card</option>
                        <option value="Razorpay">Payment Gateway</option>
                      </select>
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Payment Date</label>
                      <input type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                    </div>
                    <div>
                      <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>Transaction Reference</label>
                      <input placeholder="e.g. UTR123456" value={payTxRef} onChange={(e) => setPayTxRef(e.target.value)} style={{ width: '100%', padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12.5px' }} />
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#065f46', cursor: 'pointer' }}>
                    <input type="checkbox" checked={activateOnVerify} onChange={(e) => setActivateOnVerify(e.target.checked)} />
                    <span>Activate Advertisement immediately upon payment verification</span>
                  </label>
                  <button
                    type="button"
                    disabled={actionBusy}
                    onClick={handleVerifyPayment}
                    style={{ padding: '8px 12px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '5px' }}
                  >
                    <CreditCard size={13} /> Verify Payment {activateOnVerify ? '& Activate Ad' : ''}
                  </button>

                  <div style={{ display: 'flex', gap: '6px', paddingTop: '6px', borderTop: '1px solid #f1f5f9', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleActivateAd}
                      style={{ flex: 1, padding: '7px 10px', borderRadius: '8px', border: '1px solid #10b981', background: '#ecfdf5', color: '#059669', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Activate Ad
                    </button>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleDisableAd}
                      style={{ flex: 1, padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#475569', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                    >
                      Disable Ad
                    </button>
                  </div>

                  {/* Extend Advertisement */}
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <input
                      type="number"
                      min={1}
                      value={extendDays}
                      onChange={(e) => setExtendDays(e.target.value)}
                      style={{ width: '72px', padding: '6px 8px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
                    />
                    <span style={{ fontSize: '11.5px', color: '#64748b' }}>days</span>
                    <button
                      type="button"
                      disabled={actionBusy}
                      onClick={handleExtendAd}
                      style={{ flex: 1, padding: '7px 10px', borderRadius: '8px', border: 'none', background: '#0284c7', color: '#ffffff', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                    >
                      <Calendar size={12} /> Extend Advertisement
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Section 4: Payment History & Audit Log Trail */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px' }}>
              <div style={{ background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '12px' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                  Payment Transactions ({adPayments.length})
                </div>
                {adPayments.length === 0 ? (
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>No payment records yet.</div>
                ) : (
                  adPayments.map((pay) => (
                    <div key={pay.id} style={{ padding: '6px 8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', marginBottom: '6px', fontSize: '11px' }}>
                      <div><strong>₹{pay.amount}</strong> • {pay.payment_method} • <strong>{pay.payment_status}</strong></div>
                      {pay.transaction_id && <div style={{ color: '#64748b' }}>Tx: {pay.transaction_id}</div>}
                      {pay.verified_by && <div style={{ color: '#059669' }}>Verified by: {pay.verified_by}</div>}
                    </div>
                  ))
                )}
              </div>

              <div style={{ background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', padding: '12px', maxHeight: '190px', overflowY: 'auto' }}>
                <div style={{ fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <History size={13} /> Audit Log Trail ({auditLogs.length})
                </div>
                {auditLogs.length === 0 ? (
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>No audit events logged yet.</div>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} style={{ padding: '6px 8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', marginBottom: '6px', fontSize: '11px' }}>
                      <div style={{ fontWeight: 700, color: '#0f172a' }}>{log.action} <span style={{ color: '#64748b', fontWeight: 500 }}>({log.actor_role}: {log.actor_id})</span></div>
                      {log.notes && <div style={{ color: '#475569' }}>{log.notes}</div>}
                      <div style={{ color: '#94a3b8', fontSize: '10px' }}>{fmtDateTime(log.created_at)}</div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
