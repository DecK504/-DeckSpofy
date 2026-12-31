import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Settings as SettingsIcon,
  Globe,
  Lock,
  Bell,
  Users,
  KeyRound,
  LogOut,
  Trash2,
  UserMinus,
  Check,
  X,
} from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { smartUploadMedia } from '../lib/smartStorage';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';
import logoSrc from '../assets/logo.png';

export function SettingsPage() {
  const {
    user,
    profile,
    refreshProfile,
    updatePassword,
    signOut,
    deleteAccount,
  } = useAuth();
  const { t, lang, setLanguage } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [usernameStatus, setUsernameStatus] = useState(''); // 'ok' | 'taken' | ''
  const [bio, setBio] = useState('');
  const [avatarFile, setAvatarFile] = useState(null);

  const [publicProfile, setPublicProfile] = useState(true);
  const [publicFavorites, setPublicFavorites] = useState(true);
  const [notifyFollowers, setNotifyFollowers] = useState(true);
  const [notifySongs, setNotifySongs] = useState(true);
  const [notifyReleases, setNotifyReleases] = useState(true);

  const [followers, setFollowers] = useState([]);
  const [savingProfile, setSavingProfile] = useState(false);

  const [newPassword, setNewPassword] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setName(profile.name || '');
    setUsername(profile.username || '');
    setBio(profile.bio || '');
    setPublicProfile(Boolean(profile.privacy_public_profile));
    setPublicFavorites(Boolean(profile.privacy_public_favorites));
    setNotifyFollowers(Boolean(profile.notify_new_followers));
    setNotifySongs(Boolean(profile.notify_song_status));
    setNotifyReleases(Boolean(profile.notify_new_releases));
  }, [profile]);

  const loadFollowers = async () => {
    if (!user) return;
    const { data: rels } = await supabaseMain
      .from('followers')
      .select('id, follower_id')
      .eq('following_id', user.id);

    const ids = (rels || []).map((r) => r.follower_id);
    if (!ids.length) {
      setFollowers([]);
      return;
    }
    const { data: profs } = await supabaseMain.from('public_profiles').select('*').in('id', ids);
    setFollowers(profs || []);
  };

  useEffect(() => {
    loadFollowers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (!profile || !username.trim() || username.trim() === profile.username) {
      setUsernameStatus('');
      return;
    }
    const timer = setTimeout(async () => {
      const { data } = await supabaseMain.rpc('check_username_available', {
        p_username: username.trim(),
      });
      setUsernameStatus(data ? 'ok' : 'taken');
    }, 280);
    return () => clearTimeout(timer);
  }, [username, profile]);

  if (!user || !profile) {
    return (
      <div className="empty-state">
        <SettingsIcon size={36} color="var(--ds-sky-blue)" />
        <h2>{t('settings.title')}</h2>
        <p>{t('common.loginRequired')}</p>
        <Link to="/login" className="btn btn-primary">
          {t('nav.login')}
        </Link>
      </div>
    );
  }

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    const cleanedUsername = username
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '');

    if (!cleanedUsername || usernameStatus === 'taken') {
      showToast(t('settings.usernameTaken'), 'error');
      return;
    }

    setSavingProfile(true);
    try {
      const updates = {
        name: name.trim(),
        username: cleanedUsername,
        bio: bio.trim(),
        privacy_public_profile: publicProfile,
        privacy_public_favorites: publicFavorites,
        notify_new_followers: notifyFollowers,
        notify_song_status: notifySongs,
        notify_new_releases: notifyReleases,
        language: lang,
      };

      if (avatarFile) {
        const up = await smartUploadMedia({
          file: avatarFile,
          fileType: 'avatar',
          userId: user.id,
        });
        updates.avatar_url = up.publicUrl;
        updates.avatar_storage_node = up.storageNode;
        updates.avatar_storage_path = up.path;
      }

      const { error } = await supabaseMain.from('profiles').update(updates).eq('id', user.id);
      if (error) throw error;
      setAvatarFile(null);
      await refreshProfile();
      showToast(t('common.successSaved'), 'success');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLanguageChange = async (nextLang) => {
    setLanguage(nextLang);
    const { error } = await supabaseMain
      .from('profiles')
      .update({ language: nextLang })
      .eq('id', user.id);
    if (!error) {
      await refreshProfile();
      showToast(t('common.successSaved'), 'success');
    }
  };

  const handleRemoveFollower = async (followerId) => {
    const { error } = await supabaseMain
      .from('followers')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', user.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setFollowers((prev) => prev.filter((f) => f.id !== followerId));
    showToast(t('common.successSaved'), 'info');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 6) return;
    setSavingPass(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      showToast(t('common.successSaved'), 'success');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSavingPass(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteText.trim().toUpperCase() !== t('settings.deleteConfirmWord')) return;
    setDeleting(true);
    try {
      await deleteAccount();
      showToast(t('common.successSaved'), 'info');
      navigate('/register');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22, maxWidth: 880 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <SettingsIcon size={26} color="var(--ds-sky-blue)" />
            {t('settings.title')}
          </h1>
          <p className="page-subtitle">{t('settings.subtitle')}</p>
        </div>
      </div>

      {/* Language Card */}
      <section className="glass-panel" style={{ padding: 22 }}>
        <h2 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Globe size={18} color="var(--ds-sky-blue)" />
          {t('settings.languageSection')}
        </h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className={`tab-pill ${lang === 'es' ? 'active' : ''}`}
            onClick={() => handleLanguageChange('es')}
          >
            {lang === 'es' && <Check size={14} />} {t('settings.spanish')}
          </button>
          <button
            type="button"
            className={`tab-pill ${lang === 'en' ? 'active' : ''}`}
            onClick={() => handleLanguageChange('en')}
          >
            {lang === 'en' && <Check size={14} />} {t('settings.english')}
          </button>
        </div>
      </section>

      {/* Profile + Privacy + Notifications Form */}
      <form onSubmit={handleSaveProfile} className="glass-panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
        <h2 style={{ fontSize: '1.12rem' }}>{t('settings.profileSection')}</h2>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <img
            src={profile.avatar_url || logoSrc}
            alt={profile.name}
            style={{ width: 68, height: 68, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--ds-sky-blue)' }}
          />
          <div className="form-group" style={{ flex: 1 }}>
            <label className="form-label">{t('settings.avatar')}</label>
            <input
              type="file"
              accept="image/*"
              className="form-input"
              onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
            />
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">{t('settings.name')}</label>
            <input
              type="text"
              required
              className="form-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">{t('settings.username')}</label>
            <input
              type="text"
              required
              className="form-input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <span className="form-hint" style={{ color: usernameStatus === 'taken' ? '#FCA5A5' : usernameStatus === 'ok' ? '#86EFAC' : undefined }}>
              {usernameStatus === 'taken'
                ? t('settings.usernameTaken')
                : usernameStatus === 'ok'
                  ? t('settings.usernameAvailable')
                  : t('settings.usernameHint')}
            </span>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">{t('settings.bio')}</label>
          <textarea
            className="form-textarea"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </div>

        <div style={{ borderTop: '1px solid var(--ds-border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Lock size={16} color="var(--ds-sky-blue)" /> {t('settings.privacySection')}
          </h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.9rem' }}>
            <input type="checkbox" checked={publicProfile} onChange={(e) => setPublicProfile(e.target.checked)} />
            {t('settings.publicProfileToggle')}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.9rem' }}>
            <input type="checkbox" checked={publicFavorites} onChange={(e) => setPublicFavorites(e.target.checked)} />
            {t('settings.publicFavoritesToggle')}
          </label>
        </div>

        <div style={{ borderTop: '1px solid var(--ds-border)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={16} color="var(--ds-sky-blue)" /> {t('settings.notificationsSection')}
          </h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.9rem' }}>
            <input type="checkbox" checked={notifyFollowers} onChange={(e) => setNotifyFollowers(e.target.checked)} />
            {t('settings.notifyFollowers')}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.9rem' }}>
            <input type="checkbox" checked={notifySongs} onChange={(e) => setNotifySongs(e.target.checked)} />
            {t('settings.notifySongs')}
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: '0.9rem' }}>
            <input type="checkbox" checked={notifyReleases} onChange={(e) => setNotifyReleases(e.target.checked)} />
            {t('settings.notifyReleases')}
          </label>
        </div>

        <div>
          <button type="submit" className="btn btn-primary" disabled={savingProfile}>
            {savingProfile ? t('common.loading') : t('settings.saveProfile')}
          </button>
        </div>
      </form>

      {/* Manage Followers */}
      <section className="glass-panel" style={{ padding: 22 }}>
        <h2 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <Users size={18} color="var(--ds-sky-blue)" />
          {t('settings.followersManageSection')} ({followers.length})
        </h2>
        {followers.length === 0 ? (
          <p style={{ color: 'var(--ds-text-secondary)', margin: 0 }}>{t('community.noUsers')}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {followers.map((f) => (
              <div
                key={f.id}
                className="glass-subtle"
                style={{ padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}
              >
                <Link to={`/profile/${f.username}`} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <img src={f.avatar_url || logoSrc} alt={f.name} style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover' }} />
                  <div>
                    <strong>{f.name}</strong>
                    <div className="media-meta">@{f.username}</div>
                  </div>
                </Link>
                {!f.is_official && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleRemoveFollower(f.id)}
                  >
                    <UserMinus size={14} /> {t('settings.removeFollower')}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Password Update */}
      <form onSubmit={handleChangePassword} className="glass-panel" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ fontSize: '1.12rem', display: 'flex', alignItems: 'center', gap: 8 }}>
          <KeyRound size={18} color="var(--ds-sky-blue)" />
          {t('settings.securitySection')}
        </h2>
        <div className="form-group" style={{ maxWidth: 360 }}>
          <label className="form-label">{t('settings.newPassword')}</label>
          <input
            type="password"
            minLength={6}
            required
            className="form-input"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <div>
          <button type="submit" className="btn btn-secondary" disabled={savingPass}>
            {savingPass ? t('common.loading') : t('settings.changePasswordBtn')}
          </button>
        </div>
      </form>

      {/* Danger Zone */}
      <section className="glass-panel" style={{ padding: 22, borderColor: 'rgba(239, 68, 68, 0.25)' }}>
        <h2 style={{ fontSize: '1.12rem', marginBottom: 14 }}>{t('settings.dangerZone')}</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={async () => {
              await signOut();
              navigate('/login');
            }}
          >
            <LogOut size={16} /> {t('settings.logoutBtn')}
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => setDeleteModal(true)}
            disabled={profile.is_official}
          >
            <Trash2 size={16} /> {t('settings.deleteAccountBtn')}
          </button>
        </div>
      </section>

      {deleteModal && (
        <div className="modal-backdrop" onClick={() => setDeleteModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ color: '#FCA5A5' }}>{t('settings.deleteConfirmTitle')}</h3>
              <button type="button" className="btn-icon" onClick={() => setDeleteModal(false)}>
                <X size={18} />
              </button>
            </div>
            <p style={{ color: 'var(--ds-text-secondary)', fontSize: '0.92rem' }}>
              {t('settings.deleteConfirmDesc')}
            </p>
            <input
              type="text"
              className="form-input"
              placeholder={t('settings.deleteConfirmWord')}
              value={deleteText}
              onChange={(e) => setDeleteText(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
              <button type="button" className="btn btn-ghost" onClick={() => setDeleteModal(false)}>
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={deleting || deleteText.trim().toUpperCase() !== t('settings.deleteConfirmWord')}
                onClick={handleDeleteAccount}
              >
                {deleting ? t('common.loading') : t('settings.deleteAccountBtn')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
