import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  Share2,
  UserPlus,
  UserCheck,
  Settings,
  Lock,
  ListMusic,
  Heart,
  X,
} from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';
import { TrackRow } from '../components/TrackRow';
import { SkeletonRows } from '../components/SkeletonGrid';
import logoSrc from '../assets/logo.png';

export function ProfilePage() {
  const { username } = useParams();
  const { user, profile: ownProfile, followingSet, toggleFollowUser } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [targetProfile, setTargetProfile] = useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [followersList, setFollowersList] = useState([]);
  const [followingList, setFollowingList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [followModal, setFollowModal] = useState(null); // 'followers' | 'following' | null

  const loadProfileData = async () => {
    setLoading(true);
    let prof = null;

    if (!username) {
      prof = ownProfile;
    } else {
      const { data } = await supabaseMain
        .from('public_profiles')
        .select('*')
        .ilike('username', username.trim())
        .maybeSingle();
      prof = data || null;
    }

    if (!prof) {
      setTargetProfile(null);
      setLoading(false);
      return;
    }

    setTargetProfile(prof);
    const isMe = user?.id === prof.id;

    const [plRes, favRes, folFollowersRes, folFollowingRes] = await Promise.all([
      supabaseMain
        .from('playlists')
        .select('*')
        .eq('user_id', prof.id)
        .eq('is_public', true)
        .order('created_at', { ascending: false }),
      prof.privacy_public_favorites || isMe
        ? supabaseMain
            .from('favorites')
            .select('created_at, song:songs(*, artist:artists(*), album:albums(*))')
            .eq('user_id', prof.id)
            .order('created_at', { ascending: false })
        : Promise.resolve({ data: [] }),
      supabaseMain.from('followers').select('follower_id').eq('following_id', prof.id),
      supabaseMain.from('followers').select('following_id').eq('follower_id', prof.id),
    ]);

    setPlaylists(plRes.data || []);
    setFavorites((favRes.data || []).map((r) => r.song).filter(Boolean));

    const followerIds = (folFollowersRes.data || []).map((r) => r.follower_id);
    const followingIds = (folFollowingRes.data || []).map((r) => r.following_id);

    const [folProfilesRes, fingProfilesRes] = await Promise.all([
      followerIds.length
        ? supabaseMain.from('public_profiles').select('*').in('id', followerIds)
        : Promise.resolve({ data: [] }),
      followingIds.length
        ? supabaseMain.from('public_profiles').select('*').in('id', followingIds)
        : Promise.resolve({ data: [] }),
    ]);

    setFollowersList(folProfilesRes.data || []);
    setFollowingList(fingProfilesRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    loadProfileData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [username, ownProfile, user]);

  if (!username && !user) {
    return (
      <div className="empty-state">
        <h2>{t('nav.profile')}</h2>
        <p>{t('common.loginRequired')}</p>
        <Link to="/login" className="btn btn-primary">
          {t('nav.login')}
        </Link>
      </div>
    );
  }

  if (loading) return <SkeletonRows count={4} />;

  if (!targetProfile) {
    return (
      <div className="empty-state">
        <p>{t('community.noUsers')}</p>
        <Link to="/community" className="btn btn-secondary">
          {t('nav.community')}
        </Link>
      </div>
    );
  }

  const isMe = user?.id === targetProfile.id;
  if (!isMe && !targetProfile.privacy_public_profile) {
    return (
      <div className="empty-state">
        <Lock size={34} color="var(--ds-sky-blue)" />
        <h2>@{targetProfile.username}</h2>
        <p>{t('community.privateProfile')}</p>
      </div>
    );
  }

  const isFollowing = followingSet.has(targetProfile.id);

  const handleShareProfile = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#/profile/${targetProfile.username}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `${targetProfile.name} (@${targetProfile.username})`, url: shareUrl });
        return;
      } catch {
        // clipboard fallback
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    showToast(t('community.copiedProfile'), 'success');
  };

  const modalUsers = followModal === 'followers' ? followersList : followingList;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
      {/* Profile Header */}
      <section
        className="glass-panel"
        style={{
          padding: 26,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 24,
        }}
      >
        <img
          src={targetProfile.avatar_url || logoSrc}
          alt={targetProfile.name}
          style={{
            width: 124,
            height: 124,
            borderRadius: '50%',
            objectFit: 'cover',
            border: '2px solid var(--ds-sky-blue)',
          }}
        />

        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="page-title">{targetProfile.name}</h1>
            {targetProfile.is_official && (
              <span className="badge badge-official">
                <BadgeCheck size={14} /> {t('brand.officialBadge')}
              </span>
            )}
          </div>
          <div style={{ color: 'var(--ds-sky-blue)', fontWeight: 600 }}>@{targetProfile.username}</div>
          {targetProfile.bio && (
            <p style={{ margin: '2px 0', color: 'var(--ds-text-secondary)', maxWidth: 640 }}>
              {targetProfile.bio}
            </p>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 18, marginTop: 4 }}>
            <button
              type="button"
              onClick={() => setFollowModal('followers')}
              style={{ color: 'var(--ds-text-primary)', fontWeight: 700, fontSize: '0.92rem' }}
            >
              {followersList.length}{' '}
              <span style={{ color: 'var(--ds-text-secondary)', fontWeight: 400 }}>
                {t('community.followers')}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFollowModal('following')}
              style={{ color: 'var(--ds-text-primary)', fontWeight: 700, fontSize: '0.92rem' }}
            >
              {followingList.length}{' '}
              <span style={{ color: 'var(--ds-text-secondary)', fontWeight: 400 }}>
                {t('community.followingCount')}
              </span>
            </button>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
            {!isMe && (
              <button
                type="button"
                className={`btn btn-sm ${isFollowing ? 'btn-secondary' : 'btn-primary'}`}
                onClick={async () => {
                  await toggleFollowUser(targetProfile.id);
                  await loadProfileData();
                }}
              >
                {isFollowing ? (
                  <>
                    <UserCheck size={15} /> {t('community.unfollow')}
                  </>
                ) : (
                  <>
                    <UserPlus size={15} /> {t('community.follow')}
                  </>
                )}
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleShareProfile}>
              <Share2 size={15} /> {t('community.shareProfile')}
            </button>
            {isMe && (
              <Link to="/settings" className="btn btn-secondary btn-sm">
                <Settings size={15} /> {t('nav.settings')}
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Public Playlists */}
      <section>
        <div className="section-heading">
          <h2>
            <ListMusic size={20} color="var(--ds-sky-blue)" />
            {t('community.publicPlaylists')} ({playlists.length})
          </h2>
        </div>
        {playlists.length === 0 ? (
          <div className="empty-state">
            <p>{t('playlists.emptySongs')}</p>
          </div>
        ) : (
          <div className="card-grid">
            {playlists.map((pl) => (
              <Link key={pl.id} to={`/playlists/${pl.id}`} className="media-card">
                <div className="media-cover-wrap">
                  <img src={pl.cover_url || logoSrc} alt={pl.name} className="media-cover" />
                </div>
                <div className="media-title">{pl.name}</div>
                <div className="media-meta">{pl.description || t('playlists.publicBadge')}</div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Public Favorites */}
      <section>
        <div className="section-heading">
          <h2>
            <Heart size={20} color="var(--ds-sky-blue)" />
            {t('community.publicFavorites')}
          </h2>
        </div>
        {!targetProfile.privacy_public_favorites && !isMe ? (
          <div className="glass-subtle" style={{ padding: 18, color: 'var(--ds-text-secondary)' }}>
            <Lock size={16} style={{ verticalAlign: 'middle', marginRight: 8 }} />
            {t('community.privateFavorites')}
          </div>
        ) : favorites.length === 0 ? (
          <div className="empty-state">
            <p>{t('library.emptyFavorites')}</p>
          </div>
        ) : (
          <div className="track-list">
            {favorites.map((s, idx) => (
              <TrackRow key={s.id} song={s} index={idx} queue={favorites} />
            ))}
          </div>
        )}
      </section>

      {/* Followers / Following Modal */}
      {followModal && (
        <div className="modal-backdrop" onClick={() => setFollowModal(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>
                {followModal === 'followers' ? t('community.followers') : t('community.followingCount')}
              </h3>
              <button type="button" className="btn-icon" onClick={() => setFollowModal(null)}>
                <X size={18} />
              </button>
            </div>
            {modalUsers.length === 0 ? (
              <p style={{ color: 'var(--ds-text-secondary)' }}>{t('community.noUsers')}</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {modalUsers.map((u) => (
                  <div
                    key={u.id}
                    className="glass-subtle"
                    style={{
                      padding: 10,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                    }}
                  >
                    <Link
                      to={`/profile/${u.username}`}
                      onClick={() => setFollowModal(null)}
                      style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                    >
                      <img
                        src={u.avatar_url || logoSrc}
                        alt={u.name}
                        style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }}
                      />
                      <div>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div className="media-meta">@{u.username}</div>
                      </div>
                    </Link>

                    {user && user.id !== u.id && (
                      <button
                        type="button"
                        className={`btn btn-sm ${followingSet.has(u.id) ? 'btn-ghost' : 'btn-primary'}`}
                        onClick={() => toggleFollowUser(u.id)}
                      >
                        {followingSet.has(u.id) ? t('community.following') : t('community.follow')}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
