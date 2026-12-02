import React, { useState, useEffect, useCallback } from 'react';
import {
  Award,
  Coins,
  IndianRupee,
  Save,
  RotateCcw,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  Users,
  Calendar,
  History,
  Video
} from 'lucide-react';
import { apiClient } from '../../services/apiClient';
import type { CreatorRewardSettings, AdminRewardReportData } from '../../types';

const PRESET_EXAMPLES = [
  { label: '100 pts = ₹2 (Default)', pointsRequired: 100, amountInr: 2 },
  { label: '100 pts = ₹5', pointsRequired: 100, amountInr: 5 },
  { label: '100 pts = ₹10', pointsRequired: 100, amountInr: 10 },
  { label: '100 pts = ₹50', pointsRequired: 100, amountInr: 50 },
  { label: '100 pts = ₹100', pointsRequired: 100, amountInr: 100 }
];

interface CreatorRewardsManagerProps {
  onSettingsUpdated?: (settings: CreatorRewardSettings) => void;
}

export const CreatorRewardsManager: React.FC<CreatorRewardsManagerProps> = ({
  onSettingsUpdated
}) => {
  const [savedSettings, setSavedSettings] = useState<CreatorRewardSettings>({
    id: 'default',
    pointsPerVideo: 100,
    conversionPoints: 100,
    conversionAmountInr: 2,
    minRedemptionPoints: 100
  });

  const [pointsPerVideo, setPointsPerVideo] = useState<string>('100');
  const [conversionPoints, setConversionPoints] = useState<string>('100');
  const [conversionAmountInr, setConversionAmountInr] = useState<string>('2');
  const [minRedemptionPoints, setMinRedemptionPoints] = useState<string>('100');

  const [isLoadingSettings, setIsLoadingSettings] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [reports, setReports] = useState<AdminRewardReportData | null>(null);
  const [isLoadingReports, setIsLoadingReports] = useState<boolean>(false);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [reportView, setReportView] = useState<'creators' | 'monthly' | 'transactions'>('creators');

  const applySettingsToForm = useCallback((s: CreatorRewardSettings) => {
    setSavedSettings(s);
    setPointsPerVideo(String(s.pointsPerVideo));
    setConversionPoints(String(s.conversionPoints));
    setConversionAmountInr(String(s.conversionAmountInr));
    setMinRedemptionPoints(String(s.minRedemptionPoints ?? 100));
  }, []);

  const loadData = useCallback(async () => {
    setIsLoadingSettings(true);
    setIsLoadingReports(true);
    setReportsError(null);
    try {
      const [settingsRes, reportsRes] = await Promise.all([
        apiClient.getAdminRewardSettings().catch(() => apiClient.getRewardSettings()),
        apiClient.getAdminRewardReports().catch((err: any) => {
          setReportsError(err?.message || 'Admin login session required to load reward reports.');
          return null;
        })
      ]);
      if (settingsRes) {
        applySettingsToForm(settingsRes);
      }
      if (reportsRes) {
        setReports(reportsRes);
      }
    } finally {
      setIsLoadingSettings(false);
      setIsLoadingReports(false);
    }
  }, [applySettingsToForm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveMessage(null);

    const ppv = Math.round(Number(pointsPerVideo));
    const cp = Math.round(Number(conversionPoints));
    const inr = Number(conversionAmountInr);
    const minPts = Math.round(Number(minRedemptionPoints || cp));

    if (!Number.isFinite(ppv) || ppv < 1) {
      setSaveMessage({ type: 'error', text: 'Points per approved video must be at least 1.' });
      return;
    }
    if (!Number.isFinite(cp) || cp < 1) {
      setSaveMessage({ type: 'error', text: 'Points required for conversion must be at least 1.' });
      return;
    }
    if (!Number.isFinite(inr) || inr <= 0) {
      setSaveMessage({ type: 'error', text: 'Reward amount in INR must be greater than 0.' });
      return;
    }

    setIsSaving(true);
    try {
      const res = await apiClient.updateAdminRewardSettings({
        pointsPerVideo: ppv,
        conversionPoints: cp,
        conversionAmountInr: Number(inr.toFixed(2)),
        minRedemptionPoints: minPts >= 1 ? minPts : cp
      });
      if (res?.data) {
        applySettingsToForm(res.data);
        if (onSettingsUpdated) onSettingsUpdated(res.data);
      }
      setSaveMessage({
        type: 'success',
        text: res?.message || `Settings saved! ${ppv} pts/video • ${cp} pts = ₹${inr}. Newly approved videos will follow this rate while historical transactions remain preserved.`
      });
      // Refresh report summary cleanly
      apiClient.getAdminRewardReports().then(setReports).catch(() => {});
    } catch (err: any) {
      setSaveMessage({
        type: 'error',
        text: err?.message || 'Failed to save settings. Ensure you are signed in as an authorized Admin.'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleCancel = () => {
    applySettingsToForm(savedSettings);
    setSaveMessage(null);
  };

  const previewPpv = Math.max(1, Math.round(Number(pointsPerVideo) || 100));
  const previewCp = Math.max(1, Math.round(Number(conversionPoints) || 100));
  const previewInr = Math.max(0, Number(conversionAmountInr) || 0);
  const perVideoInr = Number(((previewPpv / previewCp) * previewInr).toFixed(2));
  const fiveVideosInr = Number((((previewPpv * 5) / previewCp) * previewInr).toFixed(2));
  const fiftyVideosInr = Number((((previewPpv * 50) / previewCp) * previewInr).toFixed(2));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* SECTION 1: CREATOR REWARDS MANAGEMENT (CONFIG) */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '10px',
                background: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Award size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                Creator Rewards Management
              </h3>
              <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0' }}>
                Admin-only configuration stored in PostgreSQL. Historical credited rupee amounts are preserved automatically.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={isLoadingSettings || isLoadingReports}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              background: '#f8fafc',
              color: '#334155',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <RefreshCw size={13} className={isLoadingReports ? 'animate-spin' : ''} />
            <span>Sync from Database</span>
          </button>
        </div>

        <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
            {/* A. Points Configuration */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                <Coins size={14} color="#ea580c" />
                <span>A. Points per Approved Video</span>
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={pointsPerVideo}
                onChange={(e) => setPointsPerVideo(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '15px',
                  fontWeight: 700,
                  boxSizing: 'border-box'
                }}
              />
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                Default: 100 points credited per approved video.
              </div>
            </div>

            {/* B1. Money Conversion - Points Required */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                <TrendingUp size={14} color="#2563eb" />
                <span>B. Points Required for Conversion</span>
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={conversionPoints}
                onChange={(e) => setConversionPoints(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '15px',
                  fontWeight: 700,
                  boxSizing: 'border-box'
                }}
              />
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                Default: 100 points unit for INR conversion.
              </div>
            </div>

            {/* B2. Money Conversion - INR Amount */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                <IndianRupee size={14} color="#059669" />
                <span>Reward Amount in INR (₹)</span>
              </label>
              <input
                type="number"
                min={0.01}
                step="0.01"
                value={conversionAmountInr}
                onChange={(e) => setConversionAmountInr(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '15px',
                  fontWeight: 700,
                  boxSizing: 'border-box'
                }}
              />
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                Default: ₹2 per 100 points. Enter any custom INR amount.
              </div>
            </div>

            {/* Min Redemption Threshold */}
            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '14px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 800, color: '#0f172a', marginBottom: '6px' }}>
                <CheckCircle2 size={14} color="#7c3aed" />
                <span>Min Redemption (Points)</span>
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={minRedemptionPoints}
                onChange={(e) => setMinRedemptionPoints(e.target.value)}
                required
                style={{
                  width: '100%',
                  padding: '9px 12px',
                  borderRadius: '8px',
                  border: '1.5px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '15px',
                  fontWeight: 700,
                  boxSizing: 'border-box'
                }}
              />
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '5px' }}>
                Shown as Next Redemption threshold on creator wallet.
              </div>
            </div>
          </div>

          {/* C. Admin Editable Preset Examples */}
          <div>
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '8px' }}>
              C. Quick Conversion Presets (Click to populate, or enter custom amount above)
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {PRESET_EXAMPLES.map((preset) => {
                const isSelected =
                  Number(conversionPoints) === preset.pointsRequired &&
                  Number(conversionAmountInr) === preset.amountInr;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setConversionPoints(String(preset.pointsRequired));
                      setConversionAmountInr(String(preset.amountInr));
                    }}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '20px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: isSelected ? '1.5px solid #ea580c' : '1px solid #cbd5e1',
                      background: isSelected ? '#fff7ed' : '#ffffff',
                      color: isSelected ? '#ea580c' : '#334155'
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Dynamic Formula Preview */}
          <div
            style={{
              background: '#fff7ed',
              border: '1px solid #fed7aa',
              borderRadius: '10px',
              padding: '12px 14px',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <div style={{ fontSize: '12px', color: '#9a3412', fontWeight: 700 }}>
              Active Calculation Preview:
              <span style={{ marginLeft: '8px', fontWeight: 600 }}>
                1 Video = {previewPpv} pts = ₹{perVideoInr} • 5 Videos = {(previewPpv * 5).toLocaleString('en-IN')} pts = ₹{fiveVideosInr.toLocaleString('en-IN')} • 50 Videos = {(previewPpv * 50).toLocaleString('en-IN')} pts = ₹{fiftyVideosInr.toLocaleString('en-IN')}
              </span>
            </div>
            {savedSettings.updatedAt && (
              <div style={{ fontSize: '11px', color: '#c2410c' }}>
                Last saved: {new Date(savedSettings.updatedAt).toLocaleString('en-IN')} {savedSettings.updatedBy ? `by ${savedSettings.updatedBy}` : ''}
              </div>
            )}
          </div>

          {saveMessage && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontSize: '12px',
                fontWeight: 700,
                background: saveMessage.type === 'success' ? '#ecfdf5' : '#fef2f2',
                border: `1px solid ${saveMessage.type === 'success' ? '#a7f3d0' : '#fecaca'}`,
                color: saveMessage.type === 'success' ? '#047857' : '#dc2626'
              }}
            >
              {saveMessage.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
              <span>{saveMessage.text}</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
            <button
              type="button"
              onClick={handleCancel}
              disabled={isSaving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 18px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                background: '#ffffff',
                color: '#475569',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <RotateCcw size={14} />
              <span>Cancel</span>
            </button>

            <button
              type="submit"
              disabled={isSaving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '9px 20px',
                borderRadius: '8px',
                border: 'none',
                background: 'linear-gradient(135deg, #ea580c 0%, #c2410c 100%)',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 800,
                cursor: isSaving ? 'wait' : 'pointer',
                boxShadow: '0 2px 6px rgba(234, 88, 12, 0.25)'
              }}
            >
              <Save size={14} />
              <span>{isSaving ? 'Saving Settings...' : 'Save Settings'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* SECTION 2: ADMIN REWARD REPORTS */}
      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '14px',
          padding: '20px',
          boxShadow: '0 2px 10px rgba(15, 23, 42, 0.04)'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
          <div>
            <h3 style={{ fontSize: '16px', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              Admin Reward Reports
            </h3>
            <p style={{ fontSize: '12px', color: '#64748b', margin: '2px 0 0' }}>
              Real-time overview of approved videos, points distributed, creator balances, monthly payout distribution & audit ledger
            </p>
          </div>

          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setReportView('creators')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: '1px solid #e2e8f0',
                background: reportView === 'creators' ? '#ea580c' : '#f8fafc',
                color: reportView === 'creators' ? '#ffffff' : '#334155'
              }}
            >
              <Users size={13} />
              <span>Creator Balances ({reports?.creators?.length || 0})</span>
            </button>
            <button
              type="button"
              onClick={() => setReportView('monthly')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: '1px solid #e2e8f0',
                background: reportView === 'monthly' ? '#ea580c' : '#f8fafc',
                color: reportView === 'monthly' ? '#ffffff' : '#334155'
              }}
            >
              <Calendar size={13} />
              <span>Monthly Distribution</span>
            </button>
            <button
              type="button"
              onClick={() => setReportView('transactions')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                border: '1px solid #e2e8f0',
                background: reportView === 'transactions' ? '#ea580c' : '#f8fafc',
                color: reportView === 'transactions' ? '#ffffff' : '#334155'
              }}
            >
              <History size={13} />
              <span>Transactions ({reports?.transactions?.length || 0})</span>
            </button>
          </div>
        </div>

        {reportsError && (
          <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', fontSize: '12px', marginBottom: '12px' }}>
            {reportsError}
          </div>
        )}

        {/* KPI Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginBottom: '18px' }}>
          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
              <Video size={14} color="#2563eb" />
              <span>TOTAL APPROVED VIDEOS</span>
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
              {(reports?.summary?.totalApprovedVideos || 0).toLocaleString('en-IN')}
            </div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
              <Coins size={14} color="#ea580c" />
              <span>TOTAL POINTS DISTRIBUTED</span>
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#ea580c', marginTop: '4px' }}>
              {(reports?.summary?.totalPointsDistributed || 0).toLocaleString('en-IN')} Pts
            </div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
              <IndianRupee size={14} color="#059669" />
              <span>TOTAL CREATOR REWARDS</span>
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#059669', marginTop: '4px' }}>
              ₹{(reports?.summary?.totalRewardsInr || 0).toLocaleString('en-IN')}
            </div>
          </div>

          <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11px', fontWeight: 700, color: '#64748b' }}>
              <Users size={14} color="#7c3aed" />
              <span>ACTIVE REWARD CREATORS</span>
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: '#0f172a', marginTop: '4px' }}>
              {(reports?.summary?.totalCreatorsWithRewards || 0).toLocaleString('en-IN')}
            </div>
          </div>
        </div>

        {/* Sub-view 1: Creator-wise points & reward balance */}
        {reportView === 'creators' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px 12px' }}>Creator</th>
                  <th style={{ padding: '10px 12px' }}>Approved Videos</th>
                  <th style={{ padding: '10px 12px' }}>Available Points</th>
                  <th style={{ padding: '10px 12px' }}>Available Reward</th>
                  <th style={{ padding: '10px 12px' }}>Lifetime Points</th>
                  <th style={{ padding: '10px 12px' }}>This Month</th>
                </tr>
              </thead>
              <tbody>
                {(!reports?.creators || reports.creators.length === 0) ? (
                  <tr>
                    <td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
                      No creator reward balances recorded yet.
                    </td>
                  </tr>
                ) : (
                  reports.creators.map((c) => (
                    <tr key={c.creatorId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{c.creatorName}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>@{c.creatorHandle}</div>
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 700 }}>{c.approvedVideosCount} Videos</td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: '#ea580c' }}>
                        {c.availablePoints.toLocaleString('en-IN')} Pts
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: '#059669' }}>
                        ₹{c.availableRewardInr.toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 600 }}>
                        {c.lifetimePoints.toLocaleString('en-IN')} Pts (₹{c.lifetimeRewardInr.toLocaleString('en-IN')})
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 600 }}>{c.monthlyPoints.toLocaleString('en-IN')} Pts</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Sub-view 2: Monthly distribution */}
        {reportView === 'monthly' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px 12px' }}>Month</th>
                  <th style={{ padding: '10px 12px' }}>Approved Videos</th>
                  <th style={{ padding: '10px 12px' }}>Points Distributed</th>
                  <th style={{ padding: '10px 12px' }}>Total Rewards (INR)</th>
                </tr>
              </thead>
              <tbody>
                {(!reports?.monthlyDistribution || reports.monthlyDistribution.length === 0) ? (
                  <tr>
                    <td colSpan={4} style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
                      No monthly distribution records yet.
                    </td>
                  </tr>
                ) : (
                  reports.monthlyDistribution.map((m) => (
                    <tr key={m.month} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 12px', fontWeight: 700, color: '#0f172a' }}>{m.month}</td>
                      <td style={{ padding: '10px 12px', fontWeight: 600 }}>{m.approvedVideos} Videos</td>
                      <td style={{ padding: '10px 12px', fontWeight: 700, color: '#ea580c' }}>
                        {m.pointsDistributed.toLocaleString('en-IN')} Pts
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: '#059669' }}>
                        ₹{m.rewardsInr.toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Sub-view 3: Individual reward transaction history */}
        {reportView === 'transactions' && (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0', textAlign: 'left', color: '#475569' }}>
                  <th style={{ padding: '10px 12px' }}>Date</th>
                  <th style={{ padding: '10px 12px' }}>Creator</th>
                  <th style={{ padding: '10px 12px' }}>Video / Reference</th>
                  <th style={{ padding: '10px 12px' }}>Points</th>
                  <th style={{ padding: '10px 12px' }}>Rate Snapshot</th>
                  <th style={{ padding: '10px 12px' }}>Reward (₹)</th>
                  <th style={{ padding: '10px 12px' }}>Type / Status</th>
                </tr>
              </thead>
              <tbody>
                {(!reports?.transactions || reports.transactions.length === 0) ? (
                  <tr>
                    <td colSpan={7} style={{ padding: '20px', textAlign: 'center', color: '#64748b' }}>
                      No reward transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  reports.transactions.map((tx) => (
                    <tr key={tx.transactionId} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '10px 12px', color: '#64748b', whiteSpace: 'nowrap' }}>
                        {new Date(tx.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <div style={{ fontWeight: 700, color: '#0f172a' }}>{tx.creatorName}</div>
                        <div style={{ fontSize: '11px', color: '#64748b' }}>@{tx.creatorHandle}</div>
                      </td>
                      <td style={{ padding: '10px 12px', maxWidth: '240px' }}>
                        <div style={{ fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {tx.videoTitle || tx.notes || tx.transactionId}
                        </div>
                        <div style={{ fontSize: '10px', color: '#94a3b8' }}>#{tx.transactionId}</div>
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: tx.pointsCredited >= 0 ? '#ea580c' : '#dc2626' }}>
                        {tx.pointsCredited >= 0 ? '+' : ''}{tx.pointsCredited.toLocaleString('en-IN')} Pts
                      </td>
                      <td style={{ padding: '10px 12px', color: '#475569' }}>
                        {tx.conversionPoints} Pts = ₹{tx.conversionAmountInr}
                      </td>
                      <td style={{ padding: '10px 12px', fontWeight: 800, color: tx.rewardAmountInr >= 0 ? '#059669' : '#dc2626' }}>
                        {tx.rewardAmountInr >= 0 ? '+' : '-'}₹{Math.abs(tx.rewardAmountInr).toLocaleString('en-IN')}
                      </td>
                      <td style={{ padding: '10px 12px' }}>
                        <span
                          style={{
                            padding: '2px 8px',
                            borderRadius: '10px',
                            fontSize: '10px',
                            fontWeight: 700,
                            background:
                              tx.transactionStatus === 'credited'
                                ? '#ecfdf5'
                                : tx.transactionStatus === 'reversed'
                                  ? '#fef2f2'
                                  : '#f1f5f9',
                            color:
                              tx.transactionStatus === 'credited'
                                ? '#059669'
                                : tx.transactionStatus === 'reversed'
                                  ? '#dc2626'
                                  : '#475569'
                          }}
                        >
                          {tx.transactionType} • {tx.transactionStatus}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
