import React from 'react';
import { X, MapPin, ShieldCheck, CheckCircle2, Share2 } from 'lucide-react';
import type { PublicProfileSummary } from '../../services/shareService';
import { buildProfileSharePayload } from '../../services/shareService';
import type { SharePayload } from '../../services/shareService';

interface PublicUserProfileModalProps {
  profile: PublicProfileSummary;
  onShare: (payload: SharePayload) => void;
  onClose: () => void;
}

export const PublicUserProfileModal: React.FC<PublicUserProfileModalProps> = ({
  profile,
  onShare,
  onClose
}) => {
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        background: 'rgba(16, 21, 46, 0.72)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        padding: '16px'
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '420px',
          background: '#FFFFFF',
          borderRadius: '20px',
          overflow: 'hidden',
          boxShadow: '0 22px 54px rgba(16, 21, 46, 0.3)'
        }}
      >
        {/* Top Banner */}
        <div
          style={{
            background: '#10152E',
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            color: '#FFFFFF'
          }}
        >
          <span style={{ fontSize: '13px', fontWeight: 800 }}>
            {profile.kind === 'creator' ? 'Spotlight360 News Creator' : 'Spotlight360 Profile'}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              onClick={() =>
                onShare(
                  buildProfileSharePayload({
                    id: profile.id,
                    displayName: profile.displayName,
                    handle: profile.handle,
                    location: profile.location,
                    avatar: profile.avatar,
                    bio: profile.bio
                  })
                )
              }
              title="Share Profile"
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '999px',
                border: 'none',
                background: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <Share2 size={14} />
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: '30px',
                height: '30px',
                borderRadius: '999px',
                border: 'none',
                background: 'rgba(255,255,255,0.16)',
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Profile Content */}
        <div style={{ padding: '20px 18px 24px', textAlign: 'center' }}>
          {profile.avatar ? (
            <img
              src={profile.avatar}
              alt={profile.displayName}
              style={{
                width: '82px',
                height: '82px',
                borderRadius: '50%',
                objectFit: 'cover',
                border: '3px solid #F4510B',
                margin: '0 auto 12px',
                display: 'block'
              }}
            />
          ) : (
            <div
              style={{
                width: '82px',
                height: '82px',
                borderRadius: '50%',
                background: '#F4510B',
                color: '#FFFFFF',
                fontSize: '28px',
                fontWeight: 900,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 12px'
              }}
            >
              {profile.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
            <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#10152E' }}>
              {profile.displayName}
            </h2>
            {profile.verified && <CheckCircle2 size={17} color="#F4510B" />}
          </div>

          <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748B', marginTop: '3px' }}>
            @{profile.handle}
          </div>

          <p style={{ fontSize: '13px', color: '#334155', lineHeight: 1.5, margin: '12px 0' }}>
            {profile.bio}
          </p>

          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '14px',
              flexWrap: 'wrap',
              fontSize: '12px',
              color: '#475569',
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              padding: '10px 12px'
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#10152E' }}>
              <MapPin size={13} color="#F4510B" />
              {profile.location}
            </span>
            {typeof profile.trustScore === 'number' && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontWeight: 700, color: '#059669' }}>
                <ShieldCheck size={13} />
                Trust Score: {profile.trustScore}%
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
