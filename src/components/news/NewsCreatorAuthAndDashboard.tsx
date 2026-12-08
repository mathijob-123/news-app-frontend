import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  BadgeCheck,
  Plus,
  Edit3,
  Trash2,
  Eye,
  LogOut,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Newspaper,
  Upload,
  ShieldCheck,
  Smartphone,
  Share2
} from 'lucide-react';
import type { LocationCoordinates } from '../../types';
import type {
  ManagedNewsPost,
  NewsCreatorProfile,
  NewsCreatorStats
} from '../../types/newsFeed';
import { apiClient } from '../../services/apiClient';
import {
  getNewsCreatorToken,
  newsFeedService,
  setNewsCreatorToken
} from '../../services/newsFeedService';
import { SubmitNewsModal } from './SubmitNewsModal';
import { ShareModal } from '../common/ShareModal';
import {
  buildNewsSharePayload,
  buildProfileSharePayload,
  SharePayload
} from '../../services/shareService';

interface NewsCreatorAuthAndDashboardProps {
  activeLocation?: LocationCoordinates;
  onClose: () => void;
  onNewsSubmitted?: () => void;
}

export const NewsCreatorAuthAndDashboard: React.FC<NewsCreatorAuthAndDashboardProps> = ({
  activeLocation,
  onClose,
  onNewsSubmitted
}) => {
  const [creator, setCreator] = useState<NewsCreatorProfile | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('register');

  // Auth form states
  const [identifier, setIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration form fields (Section 5)
  const [fullName, setFullName] = useState('');
  const [mediaName, setMediaName] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [profilePhoto, setProfilePhoto] = useState('');
  const [location, setLocation] = useState(
    activeLocation?.neighborhood || activeLocation?.placeName || 'Ponneri'
  );
  const [district, setDistrict] = useState(activeLocation?.district || 'Thiruvallur');
  const [stateName, setStateName] = useState('Tamil Nadu');
  const [address, setAddress] = useState('');
  const [verificationDocument, setVerificationDocument] = useState('');
  const [about, setAbout] = useState('');

  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard states
  const [dashTab, setDashTab] = useState<'my_news' | 'profile'>('my_news');
  const [myNews, setMyNews] = useState<ManagedNewsPost[]>([]);
  const [stats, setStats] = useState<NewsCreatorStats>({
    totalSubmitted: 0,
    approvedCount: 0,
    pendingCount: 0,
    rejectedCount: 0,
    totalViews: 0
  });
  const [dashLoading, setDashLoading] = useState(false);
  const [showPostForm, setShowPostForm] = useState(false);
  const [editingPost, setEditingPost] = useState<ManagedNewsPost | null>(null);
  const [creatorShareTarget, setCreatorShareTarget] = useState<SharePayload | null>(null);

  // OTP Verification widget
  const [otpInput, setOtpInput] = useState('');
  const [otpPromptInfo, setOtpPromptInfo] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  // Profile edit state
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setDashLoading(true);
    try {
      const data = await newsFeedService.getMySubmittedNews(true);
      setMyNews(data.items || []);
      if (data.stats) setStats(data.stats);
    } catch {
      // ignore if empty
    } finally {
      setDashLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = getNewsCreatorToken();
    if (!token) {
      setLoadingSession(false);
      return;
    }
    newsFeedService
      .getMyCreatorProfile()
      .then((profile) => {
        setCreator(profile);
        setFullName(profile.fullName || '');
        setMediaName(profile.mediaName || '');
        setLocation(profile.location || 'Ponneri');
        setDistrict(profile.district || 'Thiruvallur');
        setStateName(profile.state || 'Tamil Nadu');
        setAddress(profile.address || '');
        setProfilePhoto(profile.profilePhoto || '');
        setVerificationDocument(profile.verificationDocument || '');
        setAbout(profile.about || '');
        loadDashboard();
      })
      .catch(() => {
        setNewsCreatorToken(null);
      })
      .finally(() => setLoadingSession(false));
  }, [loadDashboard]);

  const handleUploadAsset = async (
    file: File,
    folder: 'avatars' | 'thumbnails',
    setter: (url: string) => void,
    setBusy: (b: boolean) => void
  ) => {
    setAuthError(null);
    setBusy(true);
    try {
      const url = await apiClient.uploadFileToR2(file, file.name, folder);
      setter(url);
    } catch (err: any) {
      setAuthError(err?.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { creator: created } = await newsFeedService.registerCreator({
        fullName,
        mediaName: mediaName || undefined,
        mobileNumber,
        email,
        password,
        profilePhoto: profilePhoto || undefined,
        location,
        district,
        state: stateName,
        address: address || undefined,
        verificationDocument: verificationDocument || undefined,
        about: about || undefined
      });
      setCreator(created);
      loadDashboard();
    } catch (err: any) {
      setAuthError(err?.message || 'Registration failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const { creator: loggedIn } = await newsFeedService.loginCreator(identifier, loginPassword);
      setCreator(loggedIn);
      setFullName(loggedIn.fullName || '');
      setMediaName(loggedIn.mediaName || '');
      setLocation(loggedIn.location || 'Ponneri');
      setDistrict(loggedIn.district || 'Thiruvallur');
      setStateName(loggedIn.state || 'Tamil Nadu');
      setAddress(loggedIn.address || '');
      setProfilePhoto(loggedIn.profilePhoto || '');
      setVerificationDocument(loggedIn.verificationDocument || '');
      setAbout(loggedIn.about || '');
      loadDashboard();
    } catch (err: any) {
      setAuthError(err?.message || 'Login failed');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSendOtp = async () => {
    setOtpBusy(true);
    setOtpPromptInfo(null);
    try {
      const res = await newsFeedService.sendCreatorOtp();
      setOtpPromptInfo(
        res.devOtp
          ? `${res.message} (Test OTP: ${res.devOtp})`
          : res.message
      );
    } catch (err: any) {
      setOtpPromptInfo(err?.message || 'Failed to send OTP');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpInput.trim()) return;
    setOtpBusy(true);
    try {
      const updated = await newsFeedService.verifyCreatorOtp(otpInput.trim());
      setCreator(updated);
      setOtpPromptInfo('Mobile number verified successfully.');
      setOtpInput('');
    } catch (err: any) {
      setOtpPromptInfo(err?.message || 'OTP verification failed');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setAuthBusy(true);
    try {
      const updated = await newsFeedService.updateMyCreatorProfile({
        fullName,
        mediaName: mediaName || null,
        profilePhoto: profilePhoto || null,
        location,
        district,
        state: stateName,
        address: address || null,
        verificationDocument: verificationDocument || null,
        about: about || null
      });
      setCreator(updated);
      setProfileMsg('Creator profile saved.');
    } catch (err: any) {
      setProfileMsg(err?.message || 'Update failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDeletePending = async (newsId: string) => {
    if (!window.confirm('Delete this pending news submission?')) return;
    try {
      await newsFeedService.deleteMyPendingNews(newsId, true);
      loadDashboard();
    } catch (err: any) {
      alert(err?.message || 'Unable to delete pending news.');
    }
  };

  const handleSignOutCreator = () => {
    setNewsCreatorToken(null);
    setCreator(null);
    setMyNews([]);
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 88,
        background: 'rgba(16, 21, 46, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '12px'
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '640px',
          maxHeight: '92vh',
          background: '#FFFFFF',
          borderRadius: '18px',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 22px 54px rgba(16, 21, 46, 0.3)'
        }}
      >
        {/* Top Banner */}
        <div
          style={{
            background: '#10152E',
            color: '#FFFFFF',
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <BadgeCheck size={20} color="#F4510B" />
            <div>
              <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 800 }}>
                Spotlight360 News Creator Portal
              </h3>
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#CBD5E1' }}>
                {creator
                  ? `Creator ID: ${creator.creatorId} • ${creator.mediaName || creator.fullName}`
                  : 'Separate reporter registration & dashboard (preserves normal user login)'}
              </p>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {creator && (
              <button
                type="button"
                onClick={() =>
                  setCreatorShareTarget(
                    buildProfileSharePayload({
                      id: creator.creatorId,
                      displayName: creator.mediaName || creator.fullName,
                      handle: creator.creatorId,
                      location: [creator.location, creator.district].filter(Boolean).join(', '),
                      avatar: creator.profilePhoto,
                      bio: creator.about || undefined
                    })
                  )
                }
                title="Share News Creator Profile"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: '#F4510B',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Share2 size={13} />
                Share
              </button>
            )}
            {creator && (
              <button
                type="button"
                onClick={handleSignOutCreator}
                title="Sign out of News Creator session"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'rgba(255,255,255,0.14)',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '6px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <LogOut size={13} />
                Logout
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{
                width: '32px',
                height: '32px',
                borderRadius: '999px',
                border: 'none',
                background: 'rgba(255,255,255,0.14)',
                color: '#FFFFFF',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '16px 18px', overflowY: 'auto', flex: 1 }}>
          {loadingSession ? (
            <div style={{ padding: '40px', textAlign: 'center', color: '#6B7280', fontSize: '13px' }}>
              Checking News Creator session...
            </div>
          ) : !creator ? (
            /* CREATOR REGISTRATION OR LOGIN */
            <div>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px',
                  background: '#F5F5F7',
                  padding: '4px',
                  borderRadius: '10px',
                  marginBottom: '14px'
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  style={{
                    padding: '8px',
                    borderRadius: '8px',
                    border: 'none',
                    background: authMode === 'register' ? '#F4510B' : 'transparent',
                    color: authMode === 'register' ? '#FFFFFF' : '#10152E',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  Register as News Creator
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  style={{
                    padding: '8px',
                    borderRadius: '8px',
                    border: 'none',
                    background: authMode === 'login' ? '#F4510B' : 'transparent',
                    color: authMode === 'login' ? '#FFFFFF' : '#10152E',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  Creator Sign In
                </button>
              </div>

              {authError && (
                <div
                  style={{
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#B91C1C',
                    borderRadius: '10px',
                    padding: '9px 12px',
                    fontSize: '12px',
                    fontWeight: 600,
                    marginBottom: '12px'
                  }}
                >
                  {authError}
                </div>
              )}

              {authMode === 'login' ? (
                <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
                      Email, Mobile Number, or Creator ID *
                    </label>
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. reporter@news.in or NC-123456"
                      required
                      style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, marginBottom: '4px' }}>
                      Password *
                    </label>
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #D1D5DB', fontSize: '13px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    style={{
                      background: '#F4510B',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '11px',
                      fontSize: '13px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {authBusy ? 'Signing In...' : 'Sign In to News Creator Dashboard'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        News Channel / Media Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={mediaName}
                        onChange={(e) => setMediaName(e.target.value)}
                        placeholder="e.g. Ponneri Times"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        Mobile Number *
                      </label>
                      <input
                        type="tel"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="9876543210"
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                      Password (min 6 chars) *
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        Location *
                      </label>
                      <input
                        type="text"
                        required
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        District *
                      </label>
                      <input
                        type="text"
                        required
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        State *
                      </label>
                      <input
                        type="text"
                        required
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                      Address
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        Profile Photo (Optional)
                      </label>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '8px',
                          borderRadius: '9px',
                          border: '1px dashed #D1D5DB',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          color: '#10152E'
                        }}
                      >
                        <Upload size={13} />
                        {uploadingPhoto ? 'Uploading...' : profilePhoto ? 'Photo Uploaded' : 'Upload Photo'}
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadAsset(f, 'avatars', setProfilePhoto, setUploadingPhoto);
                          }}
                        />
                      </label>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                        ID / Press Document (Optional)
                      </label>
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          padding: '8px',
                          borderRadius: '9px',
                          border: '1px dashed #D1D5DB',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          color: '#10152E'
                        }}
                      >
                        <Upload size={13} />
                        {uploadingDoc ? 'Uploading...' : verificationDocument ? 'Doc Uploaded' : 'Upload ID Doc'}
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          style={{ display: 'none' }}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleUploadAsset(f, 'thumbnails', setVerificationDocument, setUploadingDoc);
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>
                      Short Description / About
                    </label>
                    <textarea
                      rows={2}
                      value={about}
                      onChange={(e) => setAbout(e.target.value)}
                      placeholder="Brief background on your local reporting coverage..."
                      style={{ width: '100%', padding: '8px 10px', borderRadius: '9px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy || uploadingPhoto || uploadingDoc}
                    style={{
                      background: '#F4510B',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '11px',
                      fontSize: '13px',
                      fontWeight: 800,
                      cursor: 'pointer',
                      marginTop: '4px'
                    }}
                  >
                    {authBusy ? 'Creating Creator Account...' : 'Create News Creator Account'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            /* AUTHENTICATED NEWS CREATOR DASHBOARD */
            <div>
              {/* Status & OTP Strip */}
              <div
                style={{
                  background: '#F5F5F7',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  marginBottom: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '8px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      background: creator.verificationStatus === 'VERIFIED' ? '#DCFCE7' : '#FEF3C7',
                      color: creator.verificationStatus === 'VERIFIED' ? '#15803D' : '#92400E',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '999px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    <ShieldCheck size={13} />
                    {creator.verificationStatus === 'VERIFIED'
                      ? 'Verified Creator'
                      : `Verification: ${creator.verificationStatus}`}
                  </span>
                  {creator.otpVerified ? (
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#059669' }}>
                      ✓ Mobile Verified
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={otpBusy}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        background: '#FFFFFF',
                        border: '1px solid #F4510B',
                        color: '#F4510B',
                        borderRadius: '999px',
                        padding: '3px 10px',
                        fontSize: '11px',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      <Smartphone size={11} />
                      Verify Mobile OTP
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setEditingPost(null);
                    setShowPostForm(true);
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px',
                    background: '#F4510B',
                    color: '#FFFFFF',
                    border: 'none',
                    borderRadius: '9px',
                    padding: '7px 13px',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  <Plus size={14} />
                  Create News
                </button>
              </div>

              {otpPromptInfo && (
                <div
                  style={{
                    background: '#FFF7ED',
                    border: '1px solid #FED7AA',
                    borderRadius: '10px',
                    padding: '10px',
                    marginBottom: '12px',
                    fontSize: '12px'
                  }}
                >
                  <div style={{ marginBottom: '6px', fontWeight: 600, color: '#9A3412' }}>{otpPromptInfo}</div>
                  {!creator.otpVerified && (
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="text"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value)}
                        placeholder="Enter 6-digit OTP"
                        style={{ flex: 1, padding: '6px 10px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px' }}
                      />
                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={otpBusy}
                        style={{ background: '#10152E', color: '#FFFFFF', border: 'none', borderRadius: '8px', padding: '6px 12px', fontSize: '12px', fontWeight: 700, cursor: 'pointer' }}
                      >
                        Verify
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* 5 Stats Grid */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
                  gap: '6px',
                  marginBottom: '14px'
                }}
              >
                {[
                  { label: 'Submitted', value: stats.totalSubmitted, color: '#10152E' },
                  { label: 'Approved', value: stats.approvedCount, color: '#15803D' },
                  { label: 'Pending', value: stats.pendingCount, color: '#B45309' },
                  { label: 'Rejected', value: stats.rejectedCount, color: '#B91C1C' },
                  { label: 'Views', value: stats.totalViews, color: '#F4510B' }
                ].map((s) => (
                  <div
                    key={s.label}
                    style={{
                      background: '#F5F5F7',
                      borderRadius: '10px',
                      padding: '8px 6px',
                      textAlign: 'center',
                      border: '1px solid #E5E7EB'
                    }}
                  >
                    <div style={{ fontSize: '16px', fontWeight: 900, color: s.color }}>{s.value}</div>
                    <div style={{ fontSize: '10px', fontWeight: 700, color: '#4B5563' }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {/* Sub-Tabs */}
              <div style={{ display: 'flex', gap: '8px', borderBottom: '1px solid #E5E7EB', marginBottom: '12px' }}>
                <button
                  type="button"
                  onClick={() => setDashTab('my_news')}
                  style={{
                    padding: '8px 12px',
                    border: 'none',
                    borderBottom: dashTab === 'my_news' ? '2.5px solid #F4510B' : '2.5px solid transparent',
                    background: 'transparent',
                    color: dashTab === 'my_news' ? '#F4510B' : '#4B5563',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  My Submitted News ({myNews.length})
                </button>
                <button
                  type="button"
                  onClick={() => setDashTab('profile')}
                  style={{
                    padding: '8px 12px',
                    border: 'none',
                    borderBottom: dashTab === 'profile' ? '2.5px solid #F4510B' : '2.5px solid transparent',
                    background: 'transparent',
                    color: dashTab === 'profile' ? '#F4510B' : '#4B5563',
                    fontSize: '12px',
                    fontWeight: 800,
                    cursor: 'pointer'
                  }}
                >
                  Profile Settings
                </button>
              </div>

              {dashTab === 'my_news' ? (
                dashLoading ? (
                  <div style={{ padding: '24px', textAlign: 'center', fontSize: '12px', color: '#6B7280' }}>
                    Loading your submissions...
                  </div>
                ) : myNews.length === 0 ? (
                  <div style={{ padding: '28px', textAlign: 'center', background: '#F5F5F7', borderRadius: '12px' }}>
                    <Newspaper size={28} color="#F4510B" style={{ margin: '0 auto 6px' }} />
                    <div style={{ fontSize: '13px', fontWeight: 800 }}>No News Submitted Yet</div>
                    <div style={{ fontSize: '11px', color: '#6B7280', marginTop: '3px' }}>
                      Click Create News to file your first local report.
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {myNews.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          border: '1px solid #E5E7EB',
                          borderRadius: '12px',
                          padding: '10px',
                          background: '#FFFFFF'
                        }}
                      >
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <img
                            src={item.thumbnail}
                            alt={item.headline}
                            style={{ width: '74px', height: '60px', borderRadius: '8px', objectFit: 'cover', flexShrink: 0 }}
                          />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                              <span
                                style={{
                                  fontSize: '10px',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  background:
                                    item.status === 'APPROVED'
                                      ? '#DCFCE7'
                                      : item.status === 'REJECTED'
                                      ? '#FEE2E2'
                                      : '#FEF3C7',
                                  color:
                                    item.status === 'APPROVED'
                                      ? '#15803D'
                                      : item.status === 'REJECTED'
                                      ? '#B91C1C'
                                      : '#B45309',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px'
                                }}
                              >
                                {item.status === 'APPROVED' ? (
                                  <CheckCircle2 size={11} />
                                ) : item.status === 'REJECTED' ? (
                                  <AlertTriangle size={11} />
                                ) : (
                                  <Clock size={11} />
                                )}
                                {item.status}
                              </span>
                              <span style={{ fontSize: '11px', color: '#6B7280', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <Eye size={12} /> {item.viewsCount}
                              </span>
                            </div>

                            <div style={{ fontSize: '13px', fontWeight: 800, color: '#10152E', marginTop: '4px' }}>
                              {item.headline}
                            </div>
                            <div style={{ fontSize: '11px', color: '#6B7280', marginTop: '2px' }}>
                              {item.category} • {item.location}
                            </div>
                          </div>
                        </div>

                        {item.status === 'REJECTED' && item.rejectionReason && (
                          <div
                            style={{
                              marginTop: '8px',
                              background: '#FEF2F2',
                              border: '1px solid #FECACA',
                              borderRadius: '8px',
                              padding: '6px 10px',
                              fontSize: '11px',
                              color: '#B91C1C'
                            }}
                          >
                            <strong>Rejection Reason:</strong> {item.rejectionReason}
                          </div>
                        )}

                        {item.status === 'APPROVED' && (
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                            <button
                              type="button"
                              onClick={() => setCreatorShareTarget(buildNewsSharePayload(item))}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid #FED7AA',
                                background: '#FFF7ED',
                                color: '#F4510B',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              <Share2 size={12} />
                              Share
                            </button>
                          </div>
                        )}

                        {item.status !== 'APPROVED' && (
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPost(item);
                                setShowPostForm(true);
                              }}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                border: '1px solid #D1D5DB',
                                background: '#FFFFFF',
                                fontSize: '11px',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              <Edit3 size={12} />
                              Edit
                            </button>
                            {item.status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => handleDeletePending(item.id)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  padding: '5px 10px',
                                  borderRadius: '8px',
                                  border: '1px solid #FECACA',
                                  background: '#FEF2F2',
                                  color: '#B91C1C',
                                  fontSize: '11px',
                                  fontWeight: 700,
                                  cursor: 'pointer'
                                }}
                              >
                                <Trash2 size={12} />
                                Delete
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* PROFILE EDITOR */
                <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {profileMsg && (
                    <div style={{ background: '#ECFDF5', color: '#065F46', padding: '8px 10px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}>
                      {profileMsg}
                    </div>
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>Full Name</label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>Media / Channel Name</label>
                      <input
                        type="text"
                        value={mediaName}
                        onChange={(e) => setMediaName(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>Location</label>
                      <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>District</label>
                      <input
                        type="text"
                        value={district}
                        onChange={(e) => setDistrict(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>State</label>
                      <input
                        type="text"
                        value={stateName}
                        onChange={(e) => setStateName(e.target.value)}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>Address</label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '11px', fontWeight: 700, marginBottom: '3px' }}>About</label>
                    <textarea
                      rows={2}
                      value={about}
                      onChange={(e) => setAbout(e.target.value)}
                      style={{ width: '100%', padding: '8px', borderRadius: '8px', border: '1px solid #D1D5DB', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authBusy}
                    style={{
                      background: '#10152E',
                      color: '#FFFFFF',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '10px',
                      fontSize: '12px',
                      fontWeight: 800,
                      cursor: 'pointer'
                    }}
                  >
                    {authBusy ? 'Saving...' : 'Save Creator Profile'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>

      {showPostForm && (
        <SubmitNewsModal
          activeLocation={activeLocation}
          mode="creator"
          initialPost={editingPost}
          onClose={() => {
            setShowPostForm(false);
            setEditingPost(null);
          }}
          onSuccess={() => {
            setShowPostForm(false);
            setEditingPost(null);
            loadDashboard();
            onNewsSubmitted?.();
          }}
        />
      )}
      {creatorShareTarget && (
        <ShareModal
          target={creatorShareTarget}
          onClose={() => setCreatorShareTarget(null)}
        />
      )}
    </div>
  );
};
