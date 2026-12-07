import React, { useState, useEffect, useCallback } from 'react';
import {
  Newspaper,
  Plus,
  CheckCircle2,
  XCircle,
  Zap,
  Star,
  Edit3,
  Trash2,
  Eye,
  Search,
  RefreshCw,
  Users,
  ShieldCheck,
  Ban,
  History,
  Phone,
  MapPin,
  X,
  ExternalLink
} from 'lucide-react';
import type {
  AdminNewsCounts,
  ManagedNewsPost,
  NewsAdminLogItem,
  NewsCreatorProfile,
  NewsLocationItem
} from '../../../types/newsFeed';
import { NEWS_POST_CATEGORIES } from '../../../types/newsFeed';
import { newsFeedService } from '../../../services/newsFeedService';
import { SubmitNewsModal } from '../../news/SubmitNewsModal';

type AdminNewsTab =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'breaking'
  | 'trending'
  | 'all'
  | 'creators'
  | 'locations';

export const AdminNewsManagement: React.FC<{ onRefreshParentData?: () => void }> = ({
  onRefreshParentData
}) => {
  const [subTab, setSubTab] = useState<AdminNewsTab>('pending');
  const [posts, setPosts] = useState<ManagedNewsPost[]>([]);
  const [creators, setCreators] = useState<NewsCreatorProfile[]>([]);
  const [counts, setCounts] = useState<AdminNewsCounts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    breaking: 0,
    trending: 0,
    all: 0,
    creatorsPending: 0,
    creatorsTotal: 0
  });

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Modals
  const [showCreateOrEdit, setShowCreateOrEdit] = useState(false);
  const [editingPost, setEditingPost] = useState<ManagedNewsPost | null>(null);
  const [inspectPost, setInspectPost] = useState<ManagedNewsPost | null>(null);
  const [rejectTarget, setRejectTarget] = useState<ManagedNewsPost | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showLogsModal, setShowLogsModal] = useState(false);
  const [logs, setLogs] = useState<NewsAdminLogItem[]>([]);

  // Manage Locations state
  const [locations, setLocations] = useState<NewsLocationItem[]>([]);
  const [newLocName, setNewLocName] = useState('');
  const [newLocDistrict, setNewLocDistrict] = useState('Tiruvallur');
  const [newLocState, setNewLocState] = useState('Tamil Nadu');
  const [newLocOrder, setNewLocOrder] = useState('10');
  const [editingLocation, setEditingLocation] = useState<NewsLocationItem | null>(null);
  const [locBusy, setLocBusy] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [postsData, creatorsList, locationsList] = await Promise.all([
        newsFeedService.getAdminPosts({
          tab: subTab === 'creators' || subTab === 'locations' ? 'pending' : subTab,
          search: search.trim() || undefined,
          category: categoryFilter === 'All' ? undefined : categoryFilter
        }),
        subTab === 'creators' ? newsFeedService.adminGetCreators() : Promise.resolve(null),
        newsFeedService.adminGetLocations().catch(() => null)
      ]);
      setPosts(postsData.items || []);
      if (postsData.counts) setCounts(postsData.counts);
      if (creatorsList) setCreators(creatorsList);
      if (locationsList) setLocations(locationsList);
    } catch (err: any) {
      setError(err?.message || 'Failed to load news management data.');
    } finally {
      setLoading(false);
    }
  }, [subTab, search, categoryFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async (post: ManagedNewsPost, makeBreaking = false) => {
    setBusyId(post.id);
    try {
      await newsFeedService.adminApproveNews(post.id, {
        isBreaking: makeBreaking ? true : post.isBreaking
      });
      await loadData();
      onRefreshParentData?.();
    } catch (err: any) {
      alert(err?.message || 'Approve failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusyId(rejectTarget.id);
    try {
      await newsFeedService.adminRejectNews(
        rejectTarget.id,
        rejectReason.trim() || 'Rejected by Admin moderation.'
      );
      setRejectTarget(null);
      setRejectReason('');
      await loadData();
      onRefreshParentData?.();
    } catch (err: any) {
      alert(err?.message || 'Reject failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleBreaking = async (post: ManagedNewsPost) => {
    setBusyId(post.id);
    try {
      await newsFeedService.adminUpdateNews(post.id, { isBreaking: !post.isBreaking });
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (post: ManagedNewsPost) => {
    setBusyId(post.id);
    try {
      await newsFeedService.adminUpdateNews(post.id, { isFeatured: !post.isFeatured });
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleSoftDelete = async (post: ManagedNewsPost) => {
    if (!window.confirm(`Soft delete "${post.headline}"? It will be removed from public view and logged.`)) {
      return;
    }
    setBusyId(post.id);
    try {
      await newsFeedService.adminSoftDeleteNews(post.id);
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatorStatus = async (
    creatorRow: NewsCreatorProfile,
    updates: { verificationStatus?: 'PENDING' | 'VERIFIED' | 'REJECTED'; accountStatus?: 'ACTIVE' | 'SUSPENDED' }
  ) => {
    setBusyId(creatorRow.id);
    try {
      await newsFeedService.adminUpdateCreatorStatus(creatorRow.id, updates);
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Status update failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleOpenLogs = async () => {
    setShowLogsModal(true);
    try {
      const l = await newsFeedService.adminGetLogs();
      setLogs(l);
    } catch {
      setLogs([]);
    }
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLocName.trim()) return;
    setLocBusy(true);
    try {
      if (editingLocation) {
        await newsFeedService.adminUpdateLocation(editingLocation.id, {
          name: newLocName.trim(),
          district: newLocDistrict.trim() || 'Tiruvallur',
          state: newLocState.trim() || 'Tamil Nadu',
          displayOrder: Number(newLocOrder) || 100
        });
      } else {
        await newsFeedService.adminCreateLocation({
          name: newLocName.trim(),
          district: newLocDistrict.trim() || 'Tiruvallur',
          state: newLocState.trim() || 'Tamil Nadu',
          displayOrder: Number(newLocOrder) || (locations.length + 1)
        });
      }
      setEditingLocation(null);
      setNewLocName('');
      setNewLocDistrict('Tiruvallur');
      setNewLocState('Tamil Nadu');
      setNewLocOrder(String(locations.length + 2));
      await loadData();
      onRefreshParentData?.();
    } catch (err: any) {
      alert(err?.message || 'Unable to save location.');
    } finally {
      setLocBusy(false);
    }
  };

  const handleToggleLocationActive = async (loc: NewsLocationItem) => {
    setBusyId(loc.id);
    try {
      await newsFeedService.adminUpdateLocation(loc.id, { isActive: !loc.isActive });
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Toggle failed');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLocation = async (loc: NewsLocationItem) => {
    if (!window.confirm(`Delete location "${loc.name}" from News Feed hubs?`)) return;
    setBusyId(loc.id);
    try {
      await newsFeedService.adminDeleteLocation(loc.id);
      await loadData();
    } catch (err: any) {
      alert(err?.message || 'Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: AdminNewsTab; label: string; count?: number }[] = [
    { id: 'pending', label: 'Pending News', count: counts.pending },
    { id: 'approved', label: 'Approved News', count: counts.approved },
    { id: 'rejected', label: 'Rejected News', count: counts.rejected },
    { id: 'breaking', label: 'Breaking News', count: counts.breaking },
    { id: 'trending', label: 'Trending News', count: counts.trending },
    { id: 'all', label: 'All News', count: counts.all },
    { id: 'creators', label: 'News Creators', count: counts.creatorsTotal },
    { id: 'locations', label: 'Manage Locations', count: locations.filter((l) => l.isActive).length }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Top Action Header */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '14px',
          border: '1px solid #E2E8F0',
          padding: '14px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '12px',
              background: '#FFF7ED',
              color: '#F4510B',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Newspaper size={20} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 800, color: '#10152E' }}>
              News Portal & Creator Moderation
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: '#64748B' }}>
              Review Pending submissions, mark Breaking News, publish Official News & verify News Creators
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={handleOpenLogs}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '8px 12px',
              borderRadius: '10px',
              border: '1px solid #CBD5E1',
              background: '#FFFFFF',
              color: '#10152E',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            <History size={14} />
            Audit Logs
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingPost(null);
              setShowCreateOrEdit(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              borderRadius: '10px',
              border: 'none',
              background: '#F4510B',
              color: '#FFFFFF',
              fontSize: '12px',
              fontWeight: 800,
              cursor: 'pointer'
            }}
          >
            <Plus size={15} />
            Create Official News
          </button>
        </div>
      </div>

      {/* 7 Management Sub-Tabs */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          overflowX: 'auto',
          paddingBottom: '2px'
        }}
      >
        {tabs.map((t) => {
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 13px',
                borderRadius: '10px',
                border: active ? '1px solid #F4510B' : '1px solid #E2E8F0',
                background: active ? '#F4510B' : '#FFFFFF',
                color: active ? '#FFFFFF' : '#10152E',
                fontSize: '12px',
                fontWeight: 800,
                whiteSpace: 'nowrap',
                cursor: 'pointer'
              }}
            >
              <span>{t.label}</span>
              {typeof t.count === 'number' && (
                <span
                  style={{
                    fontSize: '10px',
                    padding: '1px 6px',
                    borderRadius: '999px',
                    background: active ? 'rgba(255,255,255,0.22)' : '#F1F5F9',
                    color: active ? '#FFFFFF' : '#10152E'
                  }}
                >
                  {t.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Filter Toolbar */}
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '12px',
          border: '1px solid #E2E8F0',
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          flexWrap: 'wrap'
        }}
      >
        <div
          style={{
            flex: 1,
            minWidth: '220px',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            border: '1px solid #CBD5E1',
            borderRadius: '9px',
            padding: '6px 10px'
          }}
        >
          <Search size={14} color="#64748B" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search headline, location, submitter name, phone, creator ID..."
            style={{ border: 'none', outline: 'none', width: '100%', fontSize: '12px' }}
          />
        </div>

        {subTab !== 'creators' && subTab !== 'locations' && (
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{
              padding: '7px 10px',
              borderRadius: '9px',
              border: '1px solid #CBD5E1',
              fontSize: '12px',
              fontWeight: 600
            }}
          >
            <option value="All">All Categories</option>
            {NEWS_POST_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={loadData}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            padding: '7px 12px',
            borderRadius: '9px',
            border: '1px solid #CBD5E1',
            background: '#F8FAFC',
            fontSize: '12px',
            fontWeight: 700,
            cursor: 'pointer'
          }}
        >
          <RefreshCw size={13} />
          Refresh
        </button>
      </div>

      {error && (
        <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', color: '#B91C1C', padding: '10px 12px', borderRadius: '10px', fontSize: '12px', fontWeight: 700 }}>
          {error}
        </div>
      )}

      {/* MAIN TABLE / CARDS LIST */}
      {loading ? (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '32px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
          Loading {subTab === 'creators' ? 'News Creators' : subTab === 'locations' ? 'Locations' : 'News Posts'}...
        </div>
      ) : subTab === 'locations' ? (
        /* ADMIN MANAGE LOCATIONS PANEL */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <form
            onSubmit={handleSaveLocation}
            style={{
              background: '#FFFFFF',
              borderRadius: '14px',
              border: '1px solid #E2E8F0',
              padding: '14px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 800, color: '#10152E' }}>
                {editingLocation ? `Edit Location: ${editingLocation.name}` : 'Add New News Feed Location'}
              </h3>
              {editingLocation && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingLocation(null);
                    setNewLocName('');
                    setNewLocDistrict('Tiruvallur');
                    setNewLocState('Tamil Nadu');
                  }}
                  style={{ border: 'none', background: '#F1F5F9', borderRadius: '8px', padding: '4px 10px', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>Location Name *</label>
                <input
                  type="text"
                  required
                  value={newLocName}
                  onChange={(e) => setNewLocName(e.target.value)}
                  placeholder="e.g. Ambattur"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>District *</label>
                <input
                  type="text"
                  required
                  value={newLocDistrict}
                  onChange={(e) => setNewLocDistrict(e.target.value)}
                  placeholder="Tiruvallur"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>State *</label>
                <input
                  type="text"
                  required
                  value={newLocState}
                  onChange={(e) => setNewLocState(e.target.value)}
                  placeholder="Tamil Nadu"
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>Sort Order</label>
                <input
                  type="number"
                  min={1}
                  value={newLocOrder}
                  onChange={(e) => setNewLocOrder(e.target.value)}
                  style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box' }}
                />
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="submit"
                disabled={locBusy}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px',
                  background: '#F4510B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '9px',
                  padding: '8px 16px',
                  fontSize: '12px',
                  fontWeight: 800,
                  cursor: 'pointer'
                }}
              >
                <Plus size={14} />
                {locBusy ? 'Saving...' : editingLocation ? 'Save Location' : 'Add Location'}
              </button>
            </div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {locations
              .filter((loc) => {
                if (!search.trim()) return true;
                const q = search.trim().toLowerCase();
                return `${loc.name} ${loc.district} ${loc.state}`.toLowerCase().includes(q);
              })
              .map((loc) => (
                <div
                  key={loc.id}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '12px',
                    border: '1px solid #E2E8F0',
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '10px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '10px',
                        background: loc.isActive ? '#FFF7ED' : '#F1F5F9',
                        color: loc.isActive ? '#F4510B' : '#64748B',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 900,
                        fontSize: '12px'
                      }}
                    >
                      #{loc.displayOrder}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '14px', fontWeight: 800, color: '#10152E' }}>{loc.name}</span>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 800,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            background: loc.isActive ? '#DCFCE7' : '#F1F5F9',
                            color: loc.isActive ? '#15803D' : '#64748B'
                          }}
                        >
                          {loc.isActive ? 'ACTIVE' : 'HIDDEN'}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B' }}>
                        {loc.district}, {loc.state}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      type="button"
                      disabled={busyId === loc.id}
                      onClick={() => handleToggleLocationActive(loc)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        background: loc.isActive ? '#FFFBEB' : '#ECFDF5',
                        color: loc.isActive ? '#B45309' : '#15803D',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {loc.isActive ? 'Hide' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLocation(loc);
                        setNewLocName(loc.name);
                        setNewLocDistrict(loc.district);
                        setNewLocState(loc.state);
                        setNewLocOrder(String(loc.displayOrder));
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #CBD5E1',
                        background: '#FFFFFF',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Edit3 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={busyId === loc.id}
                      onClick={() => handleDeleteLocation(loc)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: '1px solid #FECACA',
                        background: '#FEF2F2',
                        color: '#B91C1C',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : subTab === 'creators' ? (
        /* NEWS CREATORS DIRECTORY */
        creators.length === 0 ? (
          <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '32px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
            No registered News Creators found.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {creators
              .filter((c) => {
                if (!search.trim()) return true;
                const q = search.trim().toLowerCase();
                return [c.fullName, c.mediaName, c.creatorId, c.email, c.mobileNumber, c.location, c.district]
                  .filter(Boolean)
                  .join(' ')
                  .toLowerCase()
                  .includes(q);
              })
              .map((c) => (
                <div
                  key={c.id}
                  style={{
                    background: '#FFFFFF',
                    borderRadius: '14px',
                    border: '1px solid #E2E8F0',
                    padding: '12px 14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                    {c.profilePhoto ? (
                      <img
                        src={c.profilePhoto}
                        alt={c.fullName}
                        style={{ width: '48px', height: '48px', borderRadius: '12px', objectFit: 'cover' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '48px',
                          height: '48px',
                          borderRadius: '12px',
                          background: '#10152E',
                          color: '#FFFFFF',
                          fontWeight: 900,
                          fontSize: '16px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        {c.fullName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '14px', fontWeight: 800, color: '#10152E' }}>
                          {c.fullName}
                        </span>
                        {c.mediaName && (
                          <span style={{ fontSize: '11px', fontWeight: 700, color: '#F4510B', background: '#FFF7ED', padding: '2px 7px', borderRadius: '6px' }}>
                            {c.mediaName}
                          </span>
                        )}
                        <span style={{ fontSize: '11px', fontWeight: 800, color: '#475569', background: '#F1F5F9', padding: '2px 7px', borderRadius: '6px' }}>
                          {c.creatorId}
                        </span>
                      </div>
                      <div style={{ fontSize: '12px', color: '#475569', marginTop: '3px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <span>📞 {c.mobileNumber}</span>
                        <span>✉ {c.email}</span>
                        <span>📍 {c.location}, {c.district}</span>
                      </div>
                      <div style={{ fontSize: '11px', color: '#64748B', marginTop: '3px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                        <span>Posts: <strong>{c.totalPosts || 0}</strong> ({c.approvedPosts || 0} Approved)</span>
                        <span>Verification: <strong>{c.verificationStatus}</strong></span>
                        <span>Account: <strong style={{ color: c.accountStatus === 'SUSPENDED' ? '#B91C1C' : '#15803D' }}>{c.accountStatus}</strong></span>
                        {c.verificationDocument && (
                          <a href={c.verificationDocument} target="_blank" rel="noreferrer" style={{ color: '#F4510B', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <ExternalLink size={11} /> View ID Doc
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {c.verificationStatus !== 'VERIFIED' && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCreatorStatus(c, { verificationStatus: 'VERIFIED' })}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 11px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#16A34A',
                          color: '#FFFFFF',
                          fontSize: '11px',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        <ShieldCheck size={13} />
                        Verify
                      </button>
                    )}
                    {c.accountStatus === 'ACTIVE' ? (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCreatorStatus(c, { accountStatus: 'SUSPENDED' })}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: '6px 11px',
                          borderRadius: '8px',
                          border: '1px solid #FECACA',
                          background: '#FEF2F2',
                          color: '#B91C1C',
                          fontSize: '11px',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        <Ban size={13} />
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => handleCreatorStatus(c, { accountStatus: 'ACTIVE' })}
                        style={{
                          padding: '6px 11px',
                          borderRadius: '8px',
                          border: 'none',
                          background: '#10152E',
                          color: '#FFFFFF',
                          fontSize: '11px',
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        Reactivate
                      </button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        )
      ) : posts.length === 0 ? (
        <div style={{ background: '#FFFFFF', borderRadius: '14px', padding: '32px', textAlign: 'center', color: '#64748B', fontSize: '13px' }}>
          No news posts in "{subTab}" tab.
        </div>
      ) : (
        /* NEWS POSTS MODERATION LIST */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {posts.map((post) => (
            <div
              key={post.id}
              style={{
                background: '#FFFFFF',
                borderRadius: '14px',
                border: '1px solid #E2E8F0',
                padding: '12px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px'
              }}
            >
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <img
                  src={post.thumbnail}
                  alt={post.headline}
                  style={{
                    width: '124px',
                    height: '88px',
                    borderRadius: '10px',
                    objectFit: 'cover',
                    flexShrink: 0,
                    background: '#F1F5F9'
                  }}
                />
                <div style={{ flex: 1, minWidth: '220px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '4px' }}>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background:
                          post.status === 'APPROVED'
                            ? '#DCFCE7'
                            : post.status === 'REJECTED'
                            ? '#FEE2E2'
                            : '#FEF3C7',
                        color:
                          post.status === 'APPROVED'
                            ? '#15803D'
                            : post.status === 'REJECTED'
                            ? '#B91C1C'
                            : '#B45309'
                      }}
                    >
                      {post.status}
                    </span>
                    <span style={{ fontSize: '10px', fontWeight: 700, background: '#F1F5F9', color: '#10152E', padding: '2px 8px', borderRadius: '6px' }}>
                      {post.category} • {post.language}
                    </span>
                    {post.isBreaking && (
                      <span style={{ fontSize: '10px', fontWeight: 800, background: '#EF4444', color: '#FFFFFF', padding: '2px 8px', borderRadius: '6px' }}>
                        ⚡ BREAKING
                      </span>
                    )}
                    {post.isFeatured && (
                      <span style={{ fontSize: '10px', fontWeight: 800, background: '#F59E0B', color: '#FFFFFF', padding: '2px 8px', borderRadius: '6px' }}>
                        ★ FEATURED
                      </span>
                    )}
                  </div>

                  <h4 style={{ margin: '0 0 4px', fontSize: '14px', fontWeight: 800, color: '#10152E' }}>
                    {post.headline}
                  </h4>
                  <p style={{ margin: '0 0 6px', fontSize: '12px', color: '#475569', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {post.description}
                  </p>

                  {/* Submitter Privacy Info (Visible ONLY to Admin) */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', fontSize: '11px', color: '#334155', background: '#F8FAFC', padding: '5px 8px', borderRadius: '8px' }}>
                    <span>
                      <strong>Publisher:</strong> {post.publisherName} ({post.publisherType})
                    </span>
                    {post.creatorId && (
                      <span>
                        <strong>Creator ID:</strong> {post.creatorId}
                      </span>
                    )}
                    {post.userId && (
                      <span>
                        <strong>User ID:</strong> {post.userId}
                      </span>
                    )}
                    {post.submitterMobile && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontWeight: 700, color: '#F4510B' }}>
                        <Phone size={11} /> {post.submitterMobile}
                      </span>
                    )}
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <MapPin size={11} /> {post.location}, {post.district}
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                      <Eye size={11} /> {post.viewsCount}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Row */}
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end', borderTop: '1px solid #F1F5F9', paddingTop: '8px' }}>
                <button
                  type="button"
                  onClick={() => setInspectPost(post)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  <Eye size={13} /> View
                </button>

                {post.status !== 'APPROVED' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleApprove(post, false)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 11px', borderRadius: '8px', border: 'none', background: '#16A34A', color: '#FFFFFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                    >
                      <CheckCircle2 size={13} /> Approve
                    </button>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleApprove(post, true)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 11px', borderRadius: '8px', border: 'none', background: '#F4510B', color: '#FFFFFF', fontSize: '11px', fontWeight: 800, cursor: 'pointer' }}
                    >
                      <Zap size={13} /> Approve & Breaking
                    </button>
                  </>
                )}

                {post.status !== 'REJECTED' && (
                  <button
                    type="button"
                    disabled={busyId === post.id}
                    onClick={() => {
                      setRejectTarget(post);
                      setRejectReason('');
                    }}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #FECACA', background: '#FEF2F2', color: '#B91C1C', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    <XCircle size={13} /> Reject
                  </button>
                )}

                {post.status === 'APPROVED' && (
                  <>
                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleToggleBreaking(post)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: post.isBreaking ? 'none' : '1px solid #FED7AA',
                        background: post.isBreaking ? '#EF4444' : '#FFF7ED',
                        color: post.isBreaking ? '#FFFFFF' : '#F4510B',
                        fontSize: '11px',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <Zap size={13} />
                      {post.isBreaking ? 'Remove Breaking' : 'Mark Breaking'}
                    </button>

                    <button
                      type="button"
                      disabled={busyId === post.id}
                      onClick={() => handleToggleFeatured(post)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '6px 10px',
                        borderRadius: '8px',
                        border: post.isFeatured ? 'none' : '1px solid #FDE68A',
                        background: post.isFeatured ? '#F59E0B' : '#FFFBEB',
                        color: post.isFeatured ? '#FFFFFF' : '#B45309',
                        fontSize: '11px',
                        fontWeight: 800,
                        cursor: 'pointer'
                      }}
                    >
                      <Star size={13} />
                      {post.isFeatured ? 'Unfeature' : 'Feature'}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setEditingPost(post);
                    setShowCreateOrEdit(true);
                  }}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  <Edit3 size={13} /> Edit
                </button>

                <button
                  type="button"
                  disabled={busyId === post.id}
                  onClick={() => handleSoftDelete(post)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', borderRadius: '8px', border: '1px solid #FECACA', background: '#FFFFFF', color: '#B91C1C', fontSize: '11px', fontWeight: 700, cursor: 'pointer' }}
                >
                  <Trash2 size={13} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ADMIN CREATE / EDIT MODAL */}
      {showCreateOrEdit && (
        <SubmitNewsModal
          mode="admin"
          initialPost={editingPost}
          onClose={() => {
            setShowCreateOrEdit(false);
            setEditingPost(null);
          }}
          onSuccess={() => {
            setShowCreateOrEdit(false);
            setEditingPost(null);
            loadData();
            onRefreshParentData?.();
          }}
        />
      )}

      {/* INSPECT FULL NEWS MODAL */}
      {inspectPost && (
        <div
          onClick={() => setInspectPost(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 95, background: 'rgba(16,21,46,0.72)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '14px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '600px', maxHeight: '90vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: '16px', padding: '18px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>Admin News Inspection</h3>
              <button type="button" onClick={() => setInspectPost(null)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '999px', padding: '6px', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>
            {inspectPost.videoUrl ? (
              <video src={inspectPost.videoUrl} poster={inspectPost.thumbnail} controls style={{ width: '100%', maxHeight: '280px', borderRadius: '12px', marginBottom: '12px', background: '#000' }} />
            ) : (
              <img src={inspectPost.thumbnail} alt={inspectPost.headline} style={{ width: '100%', maxHeight: '260px', objectFit: 'cover', borderRadius: '12px', marginBottom: '12px' }} />
            )}
            <h4 style={{ margin: '0 0 8px', fontSize: '17px', fontWeight: 800, color: '#10152E' }}>{inspectPost.headline}</h4>
            <p style={{ fontSize: '13px', lineHeight: 1.6, color: '#334155', whiteSpace: 'pre-line' }}>{inspectPost.description}</p>
            <div style={{ marginTop: '12px', background: '#F8FAFC', padding: '10px', borderRadius: '10px', fontSize: '12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              <div><strong>Submitter:</strong> {inspectPost.submitterName}</div>
              <div><strong>Mobile:</strong> {inspectPost.submitterMobile || 'N/A'}</div>
              <div><strong>User ID:</strong> {inspectPost.userId || 'N/A'}</div>
              <div><strong>Creator ID:</strong> {inspectPost.creatorId || 'N/A'}</div>
              <div><strong>Location:</strong> {inspectPost.location}, {inspectPost.district}</div>
              <div><strong>Source:</strong> {inspectPost.newsSource || 'None'}</div>
            </div>
          </div>
        </div>
      )}

      {/* REJECT REASON MODAL */}
      {rejectTarget && (
        <div
          onClick={() => setRejectTarget(null)}
          style={{ position: 'fixed', inset: 0, zIndex: 96, background: 'rgba(16,21,46,0.72)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '14px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '440px', background: '#FFFFFF', borderRadius: '16px', padding: '18px' }}
          >
            <h3 style={{ margin: '0 0 6px', fontSize: '15px', fontWeight: 800, color: '#B91C1C' }}>
              Reject News Submission
            </h3>
            <p style={{ margin: '0 0 10px', fontSize: '12px', color: '#475569' }}>
              {rejectTarget.headline}
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter clear rejection reason for the submitter/creator..."
              style={{ width: '100%', padding: '9px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '12px', boxSizing: 'border-box', marginBottom: '12px' }}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setRejectTarget(null)} style={{ padding: '8px 14px', borderRadius: '9px', border: '1px solid #CBD5E1', background: '#FFFFFF', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}>
                Cancel
              </button>
              <button
                type="button"
                disabled={busyId === rejectTarget.id}
                onClick={handleConfirmReject}
                style={{ padding: '8px 14px', borderRadius: '9px', border: 'none', background: '#DC2626', color: '#FFFFFF', fontSize: '12px', fontWeight: 800, cursor: 'pointer' }}
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN AUDIT LOGS MODAL */}
      {showLogsModal && (
        <div
          onClick={() => setShowLogsModal(false)}
          style={{ position: 'fixed', inset: 0, zIndex: 96, background: 'rgba(16,21,46,0.72)', display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '14px' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', maxWidth: '640px', maxHeight: '85vh', overflowY: 'auto', background: '#FFFFFF', borderRadius: '16px', padding: '18px' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>News Admin Audit Logs</h3>
              <button type="button" onClick={() => setShowLogsModal(false)} style={{ border: 'none', background: '#F1F5F9', borderRadius: '999px', padding: '6px', cursor: 'pointer' }}>
                <X size={16} />
              </button>
            </div>
            {logs.length === 0 ? (
              <div style={{ fontSize: '12px', color: '#64748B', padding: '20px', textAlign: 'center' }}>No audit logs recorded yet.</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {logs.map((log) => (
                  <div key={log.id} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '10px', padding: '9px 11px', fontSize: '12px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, color: '#10152E' }}>
                      <span>{log.action}</span>
                      <span style={{ fontSize: '11px', color: '#64748B' }}>{new Date(log.created_at).toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{ fontSize: '11px', color: '#475569', marginTop: '3px' }}>
                      Admin: {log.admin_id} {log.news_id ? `• News: ${log.news_id}` : ''} {log.creator_id ? `• Creator: ${log.creator_id}` : ''}
                    </div>
                    {log.remarks && <div style={{ fontSize: '11px', color: '#334155', marginTop: '2px' }}>{log.remarks}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
