import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  Edit3,
  Trash2,
  Download,
  RefreshCw,
  CheckCircle,
  XCircle,
  Sparkles,
  IndianRupee
} from 'lucide-react';
import {
  marketplaceAdminService,
  type AdvertisementPackage,
  type RealEstateAdReport
} from '../../../services/marketplaceAdminService';

interface RealEstatePackagesPanelProps {
  packages: AdvertisementPackage[];
  onPackagesChanged: () => void;
  canModerate: boolean;
}

export const RealEstatePackagesPanel: React.FC<RealEstatePackagesPanelProps> = ({
  packages,
  onPackagesChanged,
  canModerate
}) => {
  const [editingPkg, setEditingPkg] = useState<AdvertisementPackage | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [packageName, setPackageName] = useState('');
  const [durationDays, setDurationDays] = useState('3');
  const [price, setPrice] = useState('299');
  const [description, setDescription] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditingPkg(null);
    setPackageName('');
    setDurationDays('7');
    setPrice('499');
    setDescription('');
    setIsFeatured(false);
    setStatus('ACTIVE');
    setShowForm(true);
  };

  const openEdit = (pkg: AdvertisementPackage) => {
    setEditingPkg(pkg);
    setPackageName(pkg.packageName);
    setDurationDays(String(pkg.durationDays));
    setPrice(String(pkg.price));
    setDescription(pkg.description || '');
    setIsFeatured(Boolean(pkg.isFeatured));
    setStatus(pkg.status);
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packageName.trim()) return;
    setSaving(true);
    try {
      const payload = {
        packageName: packageName.trim(),
        durationDays: Math.max(1, parseInt(durationDays, 10) || 1),
        price: Math.max(0, parseFloat(price) || 0),
        description: description.trim(),
        isFeatured,
        status
      };
      const res = editingPkg
        ? await marketplaceAdminService.updateAdPackage(editingPkg.id, payload)
        : await marketplaceAdminService.createAdPackage(payload);
      if (!res.success) {
        alert(res.error || 'Failed to save package');
      } else {
        setShowForm(false);
        onPackagesChanged();
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (pkg: AdvertisementPackage) => {
    if (!window.confirm(`Delete package "${pkg.packageName}"? Existing ads keeping its snapshot will remain intact.`)) {
      return;
    }
    await marketplaceAdminService.deleteAdPackage(pkg.id);
    onPackagesChanged();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
            Advertisement Package Settings
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
            Configure Real Estate advertisement durations, prices, featured placement, and active status. No prices or durations are hardcoded.
          </p>
        </div>
        {canModerate && (
          <button
            type="button"
            onClick={openCreate}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 14px',
              borderRadius: '8px',
              border: 'none',
              background: '#ea580c',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <Plus size={15} /> Create Package
          </button>
        )}
      </div>

      {showForm && (
        <form
          onSubmit={handleSave}
          style={{ background: '#ffffff', borderRadius: '12px', border: '1.5px solid #fed7aa', padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}
        >
          <div style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>
            {editingPkg ? `Edit Package: ${editingPkg.packageName}` : 'New Advertisement Package'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Package Name *</label>
              <input
                type="text"
                required
                placeholder="e.g. Basic Ad, Featured Ad"
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Duration (Days) *</label>
              <input
                type="number"
                required
                min={1}
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Advertisement Price (₹) *</label>
              <input
                type="number"
                required
                min={0}
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Featured Placement</label>
              <select
                value={isFeatured ? 'yes' : 'no'}
                onChange={(e) => setIsFeatured(e.target.value === 'yes')}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              >
                <option value="no">No (Standard Placement)</option>
                <option value="yes">Yes (Featured Top Placement)</option>
              </select>
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, color: '#475569', marginBottom: '4px' }}>Description</label>
            <input
              type="text"
              placeholder="Package benefits & visibility description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              style={{ width: '100%', padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px' }}
            />
          </div>
          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#ea580c', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
            >
              {saving ? 'Saving...' : editingPkg ? 'Update Package' : 'Create Package'}
            </button>
          </div>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '12px' }}>
        {packages.map((pkg) => (
          <div
            key={pkg.id}
            style={{
              background: '#ffffff',
              borderRadius: '12px',
              border: pkg.isFeatured ? '1.5px solid #f59e0b' : '1px solid #e2e8f0',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
              <div>
                <div style={{ fontSize: '15px', fontWeight: 800, color: '#0f172a' }}>{pkg.packageName}</div>
                <div style={{ fontSize: '11px', color: '#64748b' }}>ID: {pkg.id}</div>
              </div>
              <span style={{ fontSize: '10px', fontWeight: 800, padding: '2px 8px', borderRadius: '999px', background: pkg.status === 'ACTIVE' ? '#dcfce7' : '#f1f5f9', color: pkg.status === 'ACTIVE' ? '#166534' : '#64748b' }}>
                {pkg.status}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '22px', fontWeight: 800, color: '#ea580c' }}>₹{pkg.price}</span>
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155' }}>• {pkg.durationDays} Days</span>
            </div>

            <div>
              {pkg.isFeatured ? (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '10.5px', fontWeight: 800, padding: '2px 8px', borderRadius: '6px', background: '#fef3c7', color: '#b45309' }}>
                  <Sparkles size={11} /> Featured Placement: Yes
                </span>
              ) : (
                <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748b' }}>Featured Placement: No</span>
              )}
            </div>

            <p style={{ margin: 0, fontSize: '12px', color: '#475569', lineHeight: 1.4, flex: 1 }}>
              {pkg.description || 'No description'}
            </p>

            {canModerate && (
              <div style={{ display: 'flex', gap: '6px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                <button
                  type="button"
                  onClick={() => openEdit(pkg)}
                  style={{ flex: 1, padding: '6px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                >
                  <Edit3 size={12} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() =>
                    marketplaceAdminService
                      .updateAdPackage(pkg.id, { status: pkg.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })
                      .then(() => onPackagesChanged())
                  }
                  style={{ flex: 1, padding: '6px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#ffffff', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}
                >
                  {pkg.status === 'ACTIVE' ? <XCircle size={12} color="#d97706" /> : <CheckCircle size={12} color="#059669" />}
                  {pkg.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(pkg)}
                  style={{ padding: '6px 9px', borderRadius: '8px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontSize: '11.5px', fontWeight: 700, cursor: 'pointer' }}
                  title="Delete Package"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export const RealEstateReportsPanel: React.FC = () => {
  const [report, setReport] = useState<RealEstateAdReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const data = await marketplaceAdminService.getRealEstateReports({
        startDate: startDate || undefined,
        endDate: endDate || undefined
      });
      setReport(data);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const handleDownloadCsv = async () => {
    const token =
      localStorage.getItem('spotlight_auth_token_v1') ||
      localStorage.getItem('spotlight_auth_token') ||
      localStorage.getItem('localpulse_auth_token');
    const url = marketplaceAdminService.getRealEstateReportCsvUrl({
      startDate: startDate || undefined,
      endDate: endDate || undefined
    });
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    const csvText = await res.text();
    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `spotlight360_real_estate_ads_report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#0f172a' }}>
            Real Estate Advertisement Reports & Revenue
          </h3>
          <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748b' }}>
            Track submissions, approvals, active/expired counts, verified revenue, pending payments, and package-wise performance.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
          />
          <span style={{ fontSize: '12px', color: '#64748b' }}>to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            style={{ padding: '7px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '12px' }}
          />
          <button
            type="button"
            onClick={loadReports}
            style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '8px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
          >
            <RefreshCw size={13} /> Refresh
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '8px 12px', borderRadius: '8px', border: 'none', background: '#0f172a', color: '#ffffff', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
          >
            <Download size={13} /> Export CSV
          </button>
        </div>
      </div>

      {loading || !report ? (
        <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '32px', textAlign: 'center', color: '#64748b' }}>
          Loading Real Estate advertisement analytics...
        </div>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '12px' }}>
            {[
              { label: 'Total Ads Submitted', value: report.totalSubmitted, color: '#0f172a' },
              { label: 'Pending Approval', value: report.pendingApproval, color: '#d97706' },
              { label: 'Active Ads', value: report.activeAds, color: '#059669' },
              { label: 'Expired Ads', value: report.expiredAds, color: '#64748b' },
              { label: 'Rejected / Disabled', value: report.rejectedAds, color: '#dc2626' },
              { label: 'Total Payments Received', value: `₹${report.totalPaymentsReceived.toLocaleString('en-IN')}`, sub: `${report.verifiedPaymentsCount} verified`, color: '#16a34a' },
              { label: 'Pending Payments', value: `₹${report.pendingPaymentsAmount.toLocaleString('en-IN')}`, sub: `${report.pendingPaymentsCount} awaiting`, color: '#ea580c' },
              { label: 'Sell / Lease Split', value: `${report.sellAds} / ${report.leaseAds}`, sub: 'Sell vs Lease ads', color: '#0284c7' }
            ].map((kpi) => (
              <div key={kpi.label} style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '14px' }}>
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#64748b' }}>{kpi.label}</div>
                <div style={{ fontSize: '22px', fontWeight: 800, color: kpi.color, marginTop: '4px' }}>{kpi.value}</div>
                {kpi.sub && <div style={{ fontSize: '11px', color: '#94a3b8', marginTop: '2px' }}>{kpi.sub}</div>}
              </div>
            ))}
          </div>

          <div style={{ background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', padding: '16px' }}>
            <h4 style={{ margin: '0 0 12px', fontSize: '14px', fontWeight: 800, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <IndianRupee size={16} color="#ea580c" /> Package-wise Revenue Breakdown
            </h4>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12.5px' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left' }}>
                    <th style={{ padding: '10px' }}>Package</th>
                    <th style={{ padding: '10px' }}>Assigned Ads</th>
                    <th style={{ padding: '10px' }}>Verified Payments</th>
                    <th style={{ padding: '10px' }}>Total Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {report.packageWiseRevenue.map((row) => (
                    <tr key={row.packageId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px', fontWeight: 700, color: '#0f172a' }}>{row.packageName}</td>
                      <td style={{ padding: '10px' }}>{row.adsCount}</td>
                      <td style={{ padding: '10px' }}>{row.verifiedPaymentsCount}</td>
                      <td style={{ padding: '10px', fontWeight: 800, color: '#059669' }}>₹{row.totalRevenue.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
