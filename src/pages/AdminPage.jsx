import { signAudio } from '../lib/secureAudio';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  LayoutDashboard,
  Users,
  Music,
  ClipboardCheck,
  HardDrive,
  RefreshCw,
  Wifi,
  RotateCcw,
  History,
  CheckCircle2,
  XCircle,
  Play,
  Info,
  Trash2,
  Ban,
  Unlock,
  FileText,
  Plus,
  X,
} from 'lucide-react';
import { supabaseMain, checkAllSupabaseNodes } from '../lib/supabaseClients';
import {
  smartUploadMedia,
  readAudioDuration,
  retryFailedStorageOperations,
  formatBytes,
  getPendingLocalRetries,
} from '../lib/smartStorage';
import { formatDuration } from '../lib/lrcParser';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from '../components/BrandLogo';
import logoSrc from '../assets/logo.png';

export function AdminPage() {
  const { user, isAdmin } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [tab, setTab] = useState('dashboard');
  const [stats, setStats] = useState(null);

  // Users
  const [users, setUsers] = useState([]);
  const [userSearch, setUserSearch] = useState('');

  // Music Catalog
  const [songs, setSongs] = useState([]);
  const [artists, setArtists] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [genres, setGenres] = useState([]);
  const [newGenreName, setNewGenreName] = useState('');

  // Direct Admin Song Upload
  const [upTitle, setUpTitle] = useState('');
  const [upArtistId, setUpArtistId] = useState('');
  const [upAlbumId, setUpAlbumId] = useState('');
  const [upGenre, setUpGenre] = useState('Pop');
  const [upAudio, setUpAudio] = useState(null);
  const [upCover, setUpCover] = useState(null);
  const [upPlainLyrics, setUpPlainLyrics] = useState('');
  const [upSyncedLrc, setUpSyncedLrc] = useState('');
  const [upFeatured, setUpFeatured] = useState(false);
  const [uploadingSong, setUploadingSong] = useState(false);

  // Create Album Form
  const [albTitle, setAlbTitle] = useState('');
  const [albArtistId, setAlbArtistId] = useState('');
  const [albGenre, setAlbGenre] = useState('Pop');
  const [albCover, setAlbCover] = useState(null);
  const [creatingAlbum, setCreatingAlbum] = useState(false);

  // Edit Lyrics Modal
  const [lyricsSong, setLyricsSong] = useState(null);
  const [editPlain, setEditPlain] = useState('');
  const [editSynced, setEditSynced] = useState('');

  // Submissions
  const [submissions, setSubmissions] = useState([]);
  const [subFilter, setSubFilter] = useState('pending');
  const [previewAudioUrl, setPreviewAudioUrl] = useState('');
  const [previewTitle, setPreviewTitle] = useState('');
  const [infoSub, setInfoSub] = useState(null);
  const [rejectSub, setRejectSub] = useState(null);
  const [rejectReason, setRejectReason] = useState('');

  // Storage
  const [health, setHealth] = useState(null);
  const [storageFiles, setStorageFiles] = useState([]);
  const [localRetryCount, setLocalRetryCount] = useState(0);
  const [showHistoryTable, setShowHistoryTable] = useState(true);
  const [checkingStorage, setCheckingStorage] = useState(false);
  const [retryingStorage, setRetryingStorage] = useState(false);

  const loadDashboardAndAll = async () => {
    const [statsRes, usersRes, songsRes, artRes, albRes, genRes, subRes, filesRes, localQ] =
      await Promise.all([
        supabaseMain.rpc('get_admin_dashboard_stats'),
        supabaseMain.from('profiles').select('*').order('created_at', { ascending: false }),
        supabaseMain
          .from('songs')
          .select('*, artist:artists(*), album:albums(*)')
          .order('created_at', { ascending: false }),
        supabaseMain.from('artists').select('*').order('name'),
        supabaseMain.from('albums').select('*, artist:artists(*)').order('created_at', { ascending: false }),
        supabaseMain.from('genres').select('*').order('name'),
        supabaseMain
          .from('song_submissions')
          .select('*, artist:artists(*)')
          .order('created_at', { ascending: false }),
        supabaseMain.from('storage_files').select('*').order('created_at', { ascending: false }).limit(80),
        getPendingLocalRetries(),
      ]);

    if (statsRes.data) setStats(statsRes.data);
    setUsers(usersRes.data || []);
    setSongs(songsRes.data || []);
    setArtists(artRes.data || []);
    setAlbums(albRes.data || []);
    setGenres(genRes.data || []);
    setSubmissions(subRes.data || []);
    setStorageFiles(filesRes.data || []);
    setLocalRetryCount((localQ || []).length);

    if (artRes.data?.length && !upArtistId) {
      setUpArtistId(artRes.data[0].id);
      setAlbArtistId(artRes.data[0].id);
    }
    if (genRes.data?.length) {
      setUpGenre(genRes.data[0].name);
      setAlbGenre(genRes.data[0].name);
    }
  };

  const runStorageHealthCheck = async () => {
    setCheckingStorage(true);
    try {
      const res = await checkAllSupabaseNodes();
      setHealth(res);
      showToast(t('admin.storage.checkConnection'), 'info');
    } finally {
      setCheckingStorage(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadDashboardAndAll();
      runStorageHealthCheck();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  if (!user || !isAdmin) {
    return (
      <div className="empty-state">
        <ShieldCheck size={38} color="var(--ds-danger)" />
        <h2>{t('admin.title')}</h2>
        <p>{t('admin.unauthorized')}</p>
        <Link to="/" className="btn btn-secondary">
          {t('nav.home')}
        </Link>
      </div>
    );
  }

  // User Actions
  const handleToggleBlock = async (targetUser) => {
    const { error } = await supabaseMain.rpc('admin_set_user_block', {
      p_user_id: targetUser.id,
      p_blocked: !targetUser.is_blocked,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(t('common.successSaved'), 'success');
    await loadDashboardAndAll();
  };

  const handleChangeRole = async (targetUser, role) => {
    const { error } = await supabaseMain.rpc('admin_set_user_role', {
      p_user_id: targetUser.id,
      p_role: role,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(t('common.successSaved'), 'success');
    await loadDashboardAndAll();
  };

  const handleDeleteUser = async (targetUser) => {
    if (!window.confirm(`${t('admin.usersMgmt.delete')} @${targetUser.username}?`)) return;
    const { error } = await supabaseMain.rpc('admin_delete_user', {
      p_user_id: targetUser.id,
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(t('common.successSaved'), 'info');
    await loadDashboardAndAll();
  };

  // Music Actions
  const handleAddGenre = async (e) => {
    e.preventDefault();
    if (!newGenreName.trim()) return;
    const slug = newGenreName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const { error } = await supabaseMain.from('genres').insert({ name: newGenreName.trim(), slug });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setNewGenreName('');
    showToast(t('common.successSaved'), 'success');
    await loadDashboardAndAll();
  };

  const handleDeleteGenre = async (id) => {
    const { error } = await supabaseMain.from('genres').delete().eq('id', id);
    if (error) showToast(error.message, 'error');
    else await loadDashboardAndAll();
  };

  const handleCreateAlbum = async (e) => {
    e.preventDefault();
    if (!albTitle.trim() || !albArtistId) return;
    setCreatingAlbum(true);
    try {
      let coverUrl = null;
      let coverNode = null;
      let coverPath = null;
      if (albCover) {
        const up = await smartUploadMedia({ file: albCover, fileType: 'album', userId: user.id });
        coverUrl = up.publicUrl;
        coverNode = up.storageNode;
        coverPath = up.path;
      }
      const { error } = await supabaseMain.from('albums').insert({
        artist_id: albArtistId,
        title: albTitle.trim(),
        genre: albGenre,
        cover_url: coverUrl,
        cover_storage_node: coverNode,
        cover_storage_path: coverPath,
        created_by: user.id,
      });
      if (error) throw error;
      setAlbTitle('');
      setAlbCover(null);
      showToast(t('common.successSaved'), 'success');
      await loadDashboardAndAll();
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setCreatingAlbum(false);
    }
  };

  const handleUploadAuthorizedSong = async (e) => {
    e.preventDefault();
    if (!upTitle.trim() || !upArtistId || !upAudio) return;
    setUploadingSong(true);
    try {
      const durationSec = await readAudioDuration(upAudio);
      const audioUp = await smartUploadMedia({
        file: upAudio,
        fileType: 'audio',
        userId: user.id,
      });
      let coverUp = null;
      if (upCover) {
        coverUp = await smartUploadMedia({
          file: upCover,
          fileType: 'cover',
          userId: user.id,
        });
      }

      const { data: songRow, error } = await supabaseMain
        .from('songs')
        .insert({
          title: upTitle.trim(),
          artist_id: upArtistId,
          album_id: upAlbumId || null,
          genre: upGenre,
          duration_seconds: durationSec,
          audio_url: audioUp.publicUrl,
          cover_url: coverUp?.publicUrl || null,
          storage_node: audioUp.storageNode,
          storage_bucket: audioUp.bucket,
          storage_path: audioUp.path,
          cover_storage_node: coverUp?.storageNode || null,
          cover_storage_path: coverUp?.path || null,
          file_size_bytes: audioUp.fileSizeBytes,
          file_hash: audioUp.sha256Hash,
          is_featured: upFeatured,
          status: 'approved',
          uploaded_by: user.id,
        })
        .select()
        .single();

      if (error) throw error;

      if (upPlainLyrics.trim() || upSyncedLrc.trim()) {
        await supabaseMain.from('lyrics').upsert({
          song_id: songRow.id,
          plain_text: upPlainLyrics,
          synced_lrc: upSyncedLrc,
          updated_by: user.id,
        });
      }

      setUpTitle('');
      setUpAudio(null);
      setUpCover(null);
      setUpPlainLyrics('');
      setUpSyncedLrc('');
      showToast(t('common.successSaved'), 'success');
      await loadDashboardAndAll();
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setUploadingSong(false);
    }
  };

  const openLyricsEditor = async (song) => {
    setLyricsSong(song);
    const { data } = await supabaseMain
      .from('lyrics')
      .select('*')
      .eq('song_id', song.id)
      .maybeSingle();
    setEditPlain(data?.plain_text || '');
    setEditSynced(data?.synced_lrc || '');
  };

  const handleSaveSongLyrics = async (e) => {
    e.preventDefault();
    if (!lyricsSong) return;
    const { error } = await supabaseMain.from('lyrics').upsert(
      {
        song_id: lyricsSong.id,
        plain_text: editPlain,
        synced_lrc: editSynced,
        updated_by: user.id,
      },
      { onConflict: 'song_id' }
    );
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setLyricsSong(null);
    showToast(t('common.successSaved'), 'success');
  };

  const handleDeleteSong = async (songId) => {
    const { error } = await supabaseMain.from('songs').delete().eq('id', songId);
    if (error) showToast(error.message, 'error');
    else {
      showToast(t('common.successSaved'), 'info');
      await loadDashboardAndAll();
    }
  };

  // Submission Approval Actions
  const handleApproveSubmission = async (subId) => {
    const { error } = await supabaseMain.rpc('approve_song_submission', { p_submission_id: subId });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(t('artists.statusApproved'), 'success');
    await loadDashboardAndAll();
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectSub || !rejectReason.trim()) return;
    const { error } = await supabaseMain.rpc('reject_song_submission', {
      p_submission_id: rejectSub.id,
      p_reason: rejectReason.trim(),
    });
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setRejectSub(null);
    setRejectReason('');
    showToast(t('artists.statusRejected'), 'info');
    await loadDashboardAndAll();
  };

  // Storage Retry
  const handleRetryFailed = async () => {
    setRetryingStorage(true);
    try {
      const res = await retryFailedStorageOperations(user.id);
      showToast(
        `${t('admin.storage.retryResult')}: ${res.recovered} OK / ${res.stillFailed} fail`,
        res.stillFailed === 0 ? 'success' : 'info'
      );
      await loadDashboardAndAll();
      await runStorageHealthCheck();
    } finally {
      setRetryingStorage(false);
    }
  };

  const filteredUsers = users.filter(
    (u) =>
      !userSearch.trim() ||
      u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.username?.toLowerCase().includes(userSearch.toLowerCase())
  );

  const visibleSubmissions = submissions.filter((s) => subFilter === 'all' || s.status === subFilter);

  const songsOnA = songs.filter((s) => s.storage_node === 'A').length;
  const songsOnB = songs.filter((s) => s.storage_node === 'B').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <BrandLogo size="sm" showText={false} />
          <div>
            <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={24} color="var(--ds-sky-blue)" />
              {t('admin.title')}
            </h1>
            <p className="page-subtitle">{t('admin.subtitle')}</p>
          </div>
        </div>
      </div>

      <div className="tab-bar">
        <button type="button" className={`tab-pill ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>
          <LayoutDashboard size={15} /> {t('admin.tabs.dashboard')}
        </button>
        <button type="button" className={`tab-pill ${tab === 'users' ? 'active' : ''}`} onClick={() => setTab('users')}>
          <Users size={15} /> {t('admin.tabs.users')}
        </button>
        <button type="button" className={`tab-pill ${tab === 'music' ? 'active' : ''}`} onClick={() => setTab('music')}>
          <Music size={15} /> {t('admin.tabs.music')}
        </button>
        <button type="button" className={`tab-pill ${tab === 'submissions' ? 'active' : ''}`} onClick={() => setTab('submissions')}>
          <ClipboardCheck size={15} /> {t('admin.tabs.submissions')} ({stats?.pending_submissions ?? 0})
        </button>
        <button type="button" className={`tab-pill ${tab === 'storage' ? 'active' : ''}`} onClick={() => setTab('storage')}>
          <HardDrive size={15} /> {t('admin.tabs.storage')}
        </button>
      </div>

      {/* DASHBOARD TAB */}
      {tab === 'dashboard' && stats && (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
            gap: 14,
          }}
        >
          {[
            { label: t('admin.stats.totalUsers'), value: stats.total_users },
            { label: t('admin.stats.activeUsers'), value: stats.active_users },
            { label: t('admin.stats.blockedUsers'), value: stats.blocked_users },
            { label: t('admin.stats.totalSongs'), value: stats.total_songs },
            { label: t('admin.stats.pendingSongs'), value: stats.pending_submissions },
            { label: t('admin.stats.artists'), value: stats.total_artists },
            { label: t('admin.stats.albums'), value: stats.total_albums },
            { label: t('admin.stats.playlists'), value: stats.total_playlists },
          ].map((card) => (
            <div key={card.label} className="glass-panel" style={{ padding: 20 }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--ds-text-secondary)' }}>{card.label}</div>
              <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--ds-font-display)', marginTop: 6, color: 'var(--ds-sky-blue)' }}>
                {card.value}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* USERS MANAGEMENT TAB */}
      {tab === 'users' && (
        <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <input
            type="search"
            className="form-input"
            style={{ maxWidth: 380 }}
            placeholder={t('admin.usersMgmt.searchPlaceholder')}
            value={userSearch}
            onChange={(e) => setUserSearch(e.target.value)}
          />

          <div className="table-wrap">
            <table className="ds-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>{t('admin.usersMgmt.role')}</th>
                  <th>{t('admin.usersMgmt.status')}</th>
                  <th>{t('admin.submissions.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img src={u.avatar_url || logoSrc} alt={u.name} style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }} />
                        <div>
                          <strong>{u.name}</strong>
                          <div className="media-meta">@{u.username}</div>
                        </div>
                      </div>
                    </td>
                    <td>{u.email}</td>
                    <td>
                      <select
                        className="form-select"
                        style={{ padding: '6px 10px', width: 120 }}
                        value={u.role}
                        disabled={u.is_official}
                        onChange={(e) => handleChangeRole(u, e.target.value)}
                      >
                        <option value="user">user</option>
                        <option value="artist">artist</option>
                        <option value="admin">admin</option>
                      </select>
                    </td>
                    <td>
                      <span className={`badge ${u.is_blocked ? 'badge-rejected' : 'badge-approved'}`}>
                        {u.is_blocked ? t('admin.usersMgmt.blocked') : t('admin.usersMgmt.active')}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <Link to={`/profile/${u.username}`} className="btn btn-ghost btn-sm">
                          {t('admin.usersMgmt.viewProfile')}
                        </Link>
                        {!u.is_official && u.id !== user.id && (
                          <>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleToggleBlock(u)}
                            >
                              {u.is_blocked ? <Unlock size={13} /> : <Ban size={13} />}
                              {u.is_blocked ? t('admin.usersMgmt.unblock') : t('admin.usersMgmt.block')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteUser(u)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MUSIC MANAGEMENT TAB */}
      {tab === 'music' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 20 }}>
            {/* Direct Authorized Song Upload */}
            <form onSubmit={handleUploadAuthorizedSong} className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
              <h2 style={{ fontSize: '1.12rem' }}>{t('admin.musicMgmt.uploadAuthorized')}</h2>

              <div className="form-group">
                <label className="form-label">{t('artists.songTitle')}</label>
                <input type="text" required className="form-input" value={upTitle} onChange={(e) => setUpTitle(e.target.value)} />
              </div>

              <div className="form-group">
                <label className="form-label">{t('admin.musicMgmt.assignArtist')}</label>
                <select className="form-select" required value={upArtistId} onChange={(e) => setUpArtistId(e.target.value)}>
                  <option value="">--</option>
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div className="form-group">
                  <label className="form-label">{t('admin.musicMgmt.selectAlbum')}</label>
                  <select className="form-select" value={upAlbumId} onChange={(e) => setUpAlbumId(e.target.value)}>
                    <option value="">Single</option>
                    {albums.map((alb) => (
                      <option key={alb.id} value={alb.id}>
                        {alb.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">{t('artists.genre')}</label>
                  <select className="form-select" value={upGenre} onChange={(e) => setUpGenre(e.target.value)}>
                    {genres.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">{t('artists.audioFile')}</label>
                <input type="file" accept="audio/*" required className="form-input" onChange={(e) => setUpAudio(e.target.files?.[0] || null)} />
              </div>

              <div className="form-group">
                <label className="form-label">{t('artists.coverFile')}</label>
                <input type="file" accept="image/*" className="form-input" onChange={(e) => setUpCover(e.target.files?.[0] || null)} />
              </div>

              <div className="form-group">
                <label className="form-label">{t('artists.plainLyrics')}</label>
                <textarea className="form-textarea" value={upPlainLyrics} onChange={(e) => setUpPlainLyrics(e.target.value)} />
              </div>

              <div className="form-group">
                <label className="form-label">{t('artists.syncedLyrics')}</label>
                <textarea className="form-textarea" value={upSyncedLrc} onChange={(e) => setUpSyncedLrc(e.target.value)} />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <input type="checkbox" checked={upFeatured} onChange={(e) => setUpFeatured(e.target.checked)} />
                Featured / Tendencia
              </label>

              <button type="submit" className="btn btn-primary" disabled={uploadingSong}>
                {uploadingSong ? t('common.loading') : t('admin.musicMgmt.uploadAuthorized')}
              </button>
            </form>

            {/* Albums & Genres Column */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <form onSubmit={handleCreateAlbum} className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ fontSize: '1.12rem' }}>{t('admin.musicMgmt.createAlbum')}</h2>
                <div className="form-group">
                  <label className="form-label">{t('artists.albumName')}</label>
                  <input type="text" required className="form-input" value={albTitle} onChange={(e) => setAlbTitle(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('admin.musicMgmt.assignArtist')}</label>
                  <select className="form-select" required value={albArtistId} onChange={(e) => setAlbArtistId(e.target.value)}>
                    <option value="">--</option>
                    {artists.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">{t('artists.genre')}</label>
                  <select className="form-select" value={albGenre} onChange={(e) => setAlbGenre(e.target.value)}>
                    {genres.map((g) => (
                      <option key={g.id} value={g.name}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">{t('playlists.coverLabel')}</label>
                  <input type="file" accept="image/*" className="form-input" onChange={(e) => setAlbCover(e.target.files?.[0] || null)} />
                </div>
                <button type="submit" className="btn btn-secondary" disabled={creatingAlbum}>
                  {creatingAlbum ? t('common.loading') : t('admin.musicMgmt.createAlbum')}
                </button>
              </form>

              <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <h2 style={{ fontSize: '1.12rem' }}>{t('admin.musicMgmt.manageGenres')}</h2>
                <form onSubmit={handleAddGenre} style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder={t('admin.musicMgmt.newGenrePlaceholder')}
                    value={newGenreName}
                    onChange={(e) => setNewGenreName(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary btn-sm">
                    <Plus size={15} /> {t('admin.musicMgmt.addGenre')}
                  </button>
                </form>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {genres.map((g) => (
                    <span key={g.id} className="badge" style={{ padding: '5px 10px' }}>
                      {g.name}
                      <button type="button" onClick={() => handleDeleteGenre(g.id)} style={{ marginLeft: 4 }}>
                        <X size={12} />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Songs Table */}
          <div className="glass-panel" style={{ padding: 20 }}>
            <h2 style={{ fontSize: '1.12rem', marginBottom: 14 }}>{t('admin.musicMgmt.songsTable')} ({songs.length})</h2>
            <div className="table-wrap">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>{t('admin.submissions.song')}</th>
                    <th>{t('admin.submissions.artist')}</th>
                    <th>{t('artists.genre')}</th>
                    <th>{t('player.storageNodeBadge')}</th>
                    <th>{t('admin.submissions.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {songs.map((s) => (
                    <tr key={s.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img src={s.cover_url || logoSrc} alt={s.title} style={{ width: 38, height: 38, borderRadius: 6, objectFit: 'cover' }} />
                          <strong>{s.title}</strong>
                        </div>
                      </td>
                      <td>{s.artist?.name}</td>
                      <td>{s.genre}</td>
                      <td>
                        <span className="badge">{s.storage_node}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openLyricsEditor(s)}>
                            <FileText size={13} /> {t('admin.musicMgmt.editLyrics')}
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteSong(s.id)}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ARTIST SUBMISSIONS TAB */}
      {tab === 'submissions' && (
        <div className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="tab-bar" style={{ marginBottom: 4 }}>
            {['pending', 'approved', 'rejected', 'all'].map((st) => (
              <button
                key={st}
                type="button"
                className={`tab-pill ${subFilter === st ? 'active' : ''}`}
                onClick={() => setSubFilter(st)}
              >
                {st === 'pending'
                  ? t('artists.statusPending')
                  : st === 'approved'
                    ? t('artists.statusApproved')
                    : st === 'rejected'
                      ? t('artists.statusRejected')
                      : t('common.all')}
              </button>
            ))}
          </div>

          {previewAudioUrl && (
            <div className="glass-subtle" style={{ padding: 14, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <strong>{previewTitle}</strong>
              </div>
              <audio src={previewAudioUrl} controls autoPlay style={{ flex: '1 1 280px', maxWidth: 460 }} />
              <button type="button" className="btn-icon" onClick={() => setPreviewAudioUrl('')}>
                <X size={16} />
              </button>
            </div>
          )}

          {visibleSubmissions.length === 0 ? (
            <div className="empty-state">
              <p>{t('admin.submissions.empty')}</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="ds-table">
                <thead>
                  <tr>
                    <th>{t('admin.submissions.artist')}</th>
                    <th>{t('admin.submissions.song')}</th>
                    <th>{t('admin.submissions.submittedAt')}</th>
                    <th>{t('admin.submissions.status')}</th>
                    <th>{t('admin.submissions.actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleSubmissions.map((sub) => (
                    <tr key={sub.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <img
                            src={sub.artist?.avatar_url || logoSrc}
                            alt={sub.artist?.name || ''}
                            style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
                          />
                          <span>{sub.artist?.name || 'Artist'}</span>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <img
                            src={sub.cover_url || logoSrc}
                            alt={sub.title}
                            style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }}
                          />
                          <div>
                            <strong>{sub.title}</strong>
                            <div className="media-meta">{sub.genre}</div>
                          </div>
                        </div>
                      </td>
                      <td>{new Date(sub.created_at).toLocaleDateString()}</td>
                      <td>
                        <span
                          className={`badge ${
                            sub.status === 'approved'
                              ? 'badge-approved'
                              : sub.status === 'rejected'
                                ? 'badge-rejected'
                                : 'badge-pending'
                          }`}
                        >
                          {sub.status}
                        </span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              signAudio(sub.audio_url).then(setPreviewAudioUrl).catch(() => alert('No se pudo cargar el audio'));
                              setPreviewTitle(`${sub.title} — ${sub.artist?.name || ''}`);
                            }}
                          >
                            <Play size={13} /> {t('admin.submissions.listen')}
                          </button>
                          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setInfoSub(sub)}>
                            <Info size={13} /> {t('admin.submissions.info')}
                          </button>
                          {sub.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => handleApproveSubmission(sub.id)}
                              >
                                <CheckCircle2 size={13} /> {t('admin.submissions.approve')}
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => setRejectSub(sub)}
                              >
                                <XCircle size={13} /> {t('admin.submissions.reject')}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STORAGE MANAGEMENT TAB */}
      {tab === 'storage' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={runStorageHealthCheck} disabled={checkingStorage}>
              <Wifi size={15} /> {t('admin.storage.checkConnection')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                await loadDashboardAndAll();
                await runStorageHealthCheck();
              }}
            >
              <RefreshCw size={15} /> {t('admin.storage.refreshInfo')}
            </button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowHistoryTable((s) => !s)}>
              <History size={15} /> {t('admin.storage.viewHistory')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleRetryFailed}
              disabled={retryingStorage}
            >
              <RotateCcw size={15} /> {t('admin.storage.retryFailed')} ({(stats?.storage_failed_count || 0) + localRetryCount})
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            {[health?.main, health?.nodeA, health?.nodeB].map((node, idx) => {
              if (!node) return null;
              const isStorage = idx > 0;
              const usedBytes =
                node.totalBytes !== null && node.totalBytes !== undefined
                  ? node.totalBytes
                  : node.key === 'A'
                    ? stats?.storage_a_bytes || 0
                    : stats?.storage_b_bytes || 0;
              const quotaBytes = node.quotaBytes || 1073741824;
              const availableBytes = Math.max(0, quotaBytes - usedBytes);
              const pct = Math.min(100, Math.round((usedBytes / quotaBytes) * 100));
              const songsNodeCount = node.key === 'A' ? songsOnA : songsOnB;
              const filesNodeCount =
                node.totalFiles !== null && node.totalFiles !== undefined
                  ? node.totalFiles
                  : node.key === 'A'
                    ? stats?.storage_a_files || 0
                    : stats?.storage_b_files || 0;

              return (
                <div key={node.key} className="glass-panel" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <strong>{node.label}</strong>
                    <span className={`badge ${node.online ? 'badge-online' : 'badge-offline'}`}>
                      {node.online ? t('admin.storage.online') : t('admin.storage.offline')} · {node.latencyMs}ms
                    </span>
                  </div>
                  <div style={{ fontSize: '0.76rem', color: 'var(--ds-text-muted)', wordBreak: 'break-all' }}>
                    {node.url}
                  </div>
                  {node.error && (
                    <div style={{ fontSize: '0.8rem', color: '#FCA5A5' }}>{node.error}</div>
                  )}

                  {isStorage && (
                    <>
                      <div style={{ height: 8, borderRadius: 99, background: 'rgba(131,185,232,0.16)', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: 'linear-gradient(90deg, var(--ds-deep-blue), var(--ds-sky-blue))' }} />
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--ds-text-secondary)' }}>
                        <span>{t('admin.storage.usedSpace')}: {formatBytes(usedBytes)}</span>
                        <span>{t('admin.storage.availableSpace')}: {formatBytes(availableBytes)}</span>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                        <span>{t('admin.storage.filesCount')}: {filesNodeCount}</span>
                        <span>{t('admin.storage.songsCount')}: {songsNodeCount}</span>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          {showHistoryTable && (
            <div className="glass-panel" style={{ padding: 20 }}>
              <h2 style={{ fontSize: '1.12rem', marginBottom: 14 }}>{t('admin.storage.uploadHistory')}</h2>
              <div className="table-wrap">
                <table className="ds-table">
                  <thead>
                    <tr>
                      <th>Node</th>
                      <th>Bucket / Path</th>
                      <th>Type</th>
                      <th>Size</th>
                      <th>Status</th>
                      <th>Error</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {storageFiles.map((sf) => (
                      <tr key={sf.id}>
                        <td><span className="badge">{sf.storage_node}</span></td>
                        <td style={{ maxWidth: 260, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {sf.bucket_name}/{sf.object_path}
                        </td>
                        <td>{sf.file_type}</td>
                        <td>{formatBytes(sf.file_size_bytes)}</td>
                        <td>
                          <span className={`badge ${sf.status === 'verified' ? 'badge-approved' : 'badge-rejected'}`}>
                            {sf.status}
                          </span>
                        </td>
                        <td style={{ color: '#FCA5A5', maxWidth: 220 }}>{sf.error_message || '-'}</td>
                        <td>{new Date(sf.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Submission Info Modal */}
      {infoSub && (
        <div className="modal-backdrop" onClick={() => setInfoSub(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{infoSub.title}</h3>
              <button type="button" className="btn-icon" onClick={() => setInfoSub(null)}>
                <X size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.9rem' }}>
              <div><strong>{t('admin.submissions.artist')}:</strong> {infoSub.artist?.name}</div>
              <div><strong>{t('artists.albumName')}:</strong> {infoSub.album_name || 'Single'}</div>
              <div><strong>{t('artists.genre')}:</strong> {infoSub.genre}</div>
              <div><strong>Duration:</strong> {formatDuration(infoSub.duration_seconds)}</div>
              <div><strong>Storage:</strong> Node {infoSub.audio_storage_node} · {formatBytes(infoSub.file_size_bytes)}</div>
              <div><strong>Rights confirmed:</strong> {infoSub.rights_confirmed ? t('common.yes') : t('common.no')}</div>
              {infoSub.plain_lyrics && (
                <div>
                  <strong>{t('artists.plainLyrics')}:</strong>
                  <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', color: 'var(--ds-text-secondary)' }}>
                    {infoSub.plain_lyrics}
                  </pre>
                </div>
              )}
              {infoSub.synced_lrc && (
                <div>
                  <strong>LRC:</strong>
                  <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'var(--ds-font-mono)', fontSize: '0.78rem', color: 'var(--ds-text-secondary)' }}>
                    {infoSub.synced_lrc}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectSub && (
        <div className="modal-backdrop" onClick={() => setRejectSub(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('admin.submissions.rejectModalTitle')}</h3>
              <button type="button" className="btn-icon" onClick={() => setRejectSub(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleConfirmReject} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ margin: 0, color: 'var(--ds-text-secondary)' }}>{rejectSub.title}</p>
              <textarea
                required
                className="form-textarea"
                placeholder={t('admin.submissions.rejectReasonPlaceholder')}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setRejectSub(null)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-danger">
                  {t('admin.submissions.confirmReject')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Song Lyrics Modal */}
      {lyricsSong && (
        <div className="modal-backdrop" onClick={() => setLyricsSong(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('admin.musicMgmt.editLyrics')}: {lyricsSong.title}</h3>
              <button type="button" className="btn-icon" onClick={() => setLyricsSong(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveSongLyrics} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">{t('artists.plainLyrics')}</label>
                <textarea className="form-textarea" value={editPlain} onChange={(e) => setEditPlain(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">{t('artists.syncedLyrics')}</label>
                <textarea
                  className="form-textarea"
                  style={{ fontFamily: 'var(--ds-font-mono)', fontSize: '0.82rem' }}
                  value={editSynced}
                  onChange={(e) => setEditSynced(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary">
                {t('common.save')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
