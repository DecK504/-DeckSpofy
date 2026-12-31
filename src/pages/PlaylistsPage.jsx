import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ListMusic,
  Plus,
  Play,
  Share2,
  Trash2,
  Edit3,
  ArrowUp,
  ArrowDown,
  Globe,
  Lock,
  X,
} from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { smartUploadMedia } from '../lib/smartStorage';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';
import { TrackRow } from '../components/TrackRow';
import { SkeletonCards, SkeletonRows } from '../components/SkeletonGrid';
import logoSrc from '../assets/logo.png';

export function PlaylistsPage() {
  const { id } = useParams();
  if (id) return <PlaylistDetailView playlistId={id} />;
  return <PlaylistsListView />;
}

function PlaylistsListView() {
  const { user } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [myPlaylists, setMyPlaylists] = useState([]);
  const [publicPlaylists, setPublicPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [coverFile, setCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [pubRes, myRes] = await Promise.all([
      supabaseMain
        .from('playlists')
        .select('*')
        .eq('is_public', true)
        .order('created_at', { ascending: false })
        .limit(24),
      user
        ? supabaseMain
            .from('playlists')
            .select('*')
            .eq('user_id', user.id)
            .order('updated_at', { ascending: false })
        : Promise.resolve({ data: [] }),
    ]);
    setPublicPlaylists(pubRes.data || []);
    setMyPlaylists(myRes.data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!user || !name.trim()) return;
    setSaving(true);
    try {
      let coverUrl = null;
      let coverNode = null;
      let coverPath = null;

      if (coverFile) {
        const up = await smartUploadMedia({
          file: coverFile,
          fileType: 'playlist',
          userId: user.id,
        });
        coverUrl = up.publicUrl;
        coverNode = up.storageNode;
        coverPath = up.path;
      }

      const { data, error } = await supabaseMain
        .from('playlists')
        .insert({
          user_id: user.id,
          name: name.trim(),
          description: description.trim(),
          cover_url: coverUrl,
          cover_storage_node: coverNode,
          cover_storage_path: coverPath,
          is_public: isPublic,
        })
        .select()
        .single();

      if (error) throw error;
      showToast(t('common.successSaved'), 'success');
      setModalOpen(false);
      setName('');
      setDescription('');
      setCoverFile(null);
      navigate(`/playlists/${data.id}`);
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ListMusic size={26} color="var(--ds-sky-blue)" />
            {t('playlists.title')}
          </h1>
          <p className="page-subtitle">{t('playlists.subtitle')}</p>
        </div>
        {user && (
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus size={18} />
            {t('playlists.createNew')}
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonCards count={6} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
          {user && (
            <section>
              <div className="section-heading">
                <h2>{t('library.playlists')}</h2>
              </div>
              {myPlaylists.length === 0 ? (
                <div className="empty-state">
                  <p>{t('playlists.emptySongs')}</p>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => setModalOpen(true)}>
                    <Plus size={15} /> {t('playlists.createNew')}
                  </button>
                </div>
              ) : (
                <div className="card-grid">
                  {myPlaylists.map((pl) => (
                    <Link key={pl.id} to={`/playlists/${pl.id}`} className="media-card">
                      <div className="media-cover-wrap">
                        <img src={pl.cover_url || logoSrc} alt={pl.name} className="media-cover" />
                      </div>
                      <div className="media-title">{pl.name}</div>
                      <div className="media-meta" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        {pl.is_public ? <Globe size={12} /> : <Lock size={12} />}
                        {pl.is_public ? t('playlists.publicBadge') : t('playlists.privateBadge')}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}

          <section>
            <div className="section-heading">
              <h2>{t('home.recommendedPlaylists')}</h2>
            </div>
            {publicPlaylists.length === 0 ? (
              <div className="empty-state">
                <p>{t('playlists.emptySongs')}</p>
              </div>
            ) : (
              <div className="card-grid">
                {publicPlaylists.map((pl) => (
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
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('playlists.createNew')}</h3>
              <button type="button" className="btn-icon" onClick={() => setModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreate} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">{t('playlists.nameLabel')}</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('playlists.descLabel')}</label>
                <textarea
                  className="form-textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('playlists.coverLabel')}</label>
                <input
                  type="file"
                  accept="image/*"
                  className="form-input"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
                />
                {t('playlists.publicLabel')}
              </label>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? t('common.loading') : t('playlists.save')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function PlaylistDetailView({ playlistId }) {
  const { user, isAdmin } = useAuth();
  const { playSong } = usePlayer();
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [playlist, setPlaylist] = useState(null);
  const [owner, setOwner] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);

  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPublic, setEditPublic] = useState(true);
  const [editCoverFile, setEditCoverFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [dragIdx, setDragIdx] = useState(null);

  const loadDetail = async () => {
    setLoading(true);
    const { data: pl } = await supabaseMain
      .from('playlists')
      .select('*')
      .eq('id', playlistId)
      .maybeSingle();

    if (!pl) {
      setPlaylist(null);
      setLoading(false);
      return;
    }

    setPlaylist(pl);
    setEditName(pl.name);
    setEditDesc(pl.description || '');
    setEditPublic(pl.is_public);

    const [ownerRes, songsRes] = await Promise.all([
      supabaseMain.from('public_profiles').select('*').eq('id', pl.user_id).maybeSingle(),
      supabaseMain
        .from('playlist_songs')
        .select('id, position, song:songs(*, artist:artists(*), album:albums(*))')
        .eq('playlist_id', playlistId)
        .order('position', { ascending: true }),
    ]);

    setOwner(ownerRes.data || null);
    setItems((songsRes.data || []).filter((r) => r.song));
    setLoading(false);
  };

  useEffect(() => {
    loadDetail();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playlistId]);

  const canEdit = Boolean(user && playlist && (user.id === playlist.user_id || isAdmin));

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updates = {
        name: editName.trim(),
        description: editDesc.trim(),
        is_public: editPublic,
      };
      if (editCoverFile && user) {
        const up = await smartUploadMedia({
          file: editCoverFile,
          fileType: 'playlist',
          userId: user.id,
        });
        updates.cover_url = up.publicUrl;
        updates.cover_storage_node = up.storageNode;
        updates.cover_storage_path = up.path;
      }

      const { error } = await supabaseMain.from('playlists').update(updates).eq('id', playlist.id);
      if (error) throw error;
      showToast(t('common.successSaved'), 'success');
      setEditing(false);
      setEditCoverFile(null);
      await loadDetail();
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const persistPositions = async (reordered) => {
    setItems(reordered);
    await Promise.all(
      reordered.map((row, idx) =>
        supabaseMain.from('playlist_songs').update({ position: idx }).eq('id', row.id)
      )
    );
  };

  const moveItem = async (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await persistPositions(copy);
  };

  const handleDropReorder = async (dropIdx) => {
    if (dragIdx === null || dragIdx === dropIdx) return;
    const copy = [...items];
    const [moved] = copy.splice(dragIdx, 1);
    copy.splice(dropIdx, 0, moved);
    setDragIdx(null);
    await persistPositions(copy);
  };

  const handleRemoveSong = async (entryId) => {
    const { error } = await supabaseMain.from('playlist_songs').delete().eq('id', entryId);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    setItems((prev) => prev.filter((it) => it.id !== entryId));
    showToast(t('playlists.removedFromPlaylist'), 'info');
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: playlist.name, url: shareUrl });
        return;
      } catch {
        // fallback clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    showToast(t('playlists.copiedLink'), 'success');
  };

  const handleDeletePlaylist = async () => {
    if (!window.confirm(t('playlists.confirmDelete'))) return;
    const { error } = await supabaseMain.from('playlists').delete().eq('id', playlist.id);
    if (error) {
      showToast(error.message, 'error');
      return;
    }
    showToast(t('common.successSaved'), 'info');
    navigate('/playlists');
  };

  if (loading) return <SkeletonRows count={5} />;

  if (!playlist) {
    return (
      <div className="empty-state">
        <p>{t('search.noResults')}</p>
        <Link to="/playlists" className="btn btn-secondary">
          {t('playlists.title')}
        </Link>
      </div>
    );
  }

  const songQueue = items.map((r) => r.song);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div
        className="glass-panel"
        style={{
          padding: 24,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 22,
        }}
      >
        <img
          src={playlist.cover_url || logoSrc}
          alt={playlist.name}
          style={{ width: 156, height: 156, borderRadius: 16, objectFit: 'cover', flexShrink: 0 }}
        />

        <div style={{ flex: '1 1 260px', display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="badge" style={{ width: 'fit-content' }}>
            {playlist.is_public ? <Globe size={12} /> : <Lock size={12} />}
            {playlist.is_public ? t('playlists.publicBadge') : t('playlists.privateBadge')}
          </span>
          <h1 className="page-title">{playlist.name}</h1>
          {playlist.description && <p className="page-subtitle">{playlist.description}</p>}
          {owner && (
            <Link to={`/profile/${owner.username}`} className="section-link" style={{ width: 'fit-content' }}>
              @{owner.username}
            </Link>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
            {songQueue.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => playSong(songQueue[0], songQueue)}
              >
                <Play size={15} fill="currentColor" /> {t('player.play')}
              </button>
            )}
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleShare}>
              <Share2 size={15} /> {t('playlists.share')}
            </button>
            {canEdit && (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}>
                  <Edit3 size={15} /> {t('common.edit')}
                </button>
                <button type="button" className="btn btn-danger btn-sm" onClick={handleDeletePlaylist}>
                  <Trash2 size={15} /> {t('playlists.delete')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="empty-state">
          <p>{t('playlists.emptySongs')}</p>
        </div>
      ) : (
        <div className="track-list">
          {items.map((entry, idx) => (
            <div
              key={entry.id}
              draggable={canEdit}
              onDragStart={() => setDragIdx(idx)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropReorder(idx)}
            >
              <TrackRow
                song={entry.song}
                index={idx}
                queue={songQueue}
                extraActions={
                  canEdit ? (
                    <>
                      <button
                        type="button"
                        className="btn-icon"
                        disabled={idx === 0}
                        onClick={() => moveItem(idx, -1)}
                        title={t('playlists.moveUp')}
                      >
                        <ArrowUp size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        disabled={idx === items.length - 1}
                        onClick={() => moveItem(idx, 1)}
                        title={t('playlists.moveDown')}
                      >
                        <ArrowDown size={15} />
                      </button>
                      <button
                        type="button"
                        className="btn-icon"
                        onClick={() => handleRemoveSong(entry.id)}
                        title={t('common.delete')}
                      >
                        <Trash2 size={15} color="#FCA5A5" />
                      </button>
                    </>
                  ) : null
                }
              />
            </div>
          ))}
        </div>
      )}

      {editing && (
        <div className="modal-backdrop" onClick={() => setEditing(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>{t('common.edit')}</h3>
              <button type="button" className="btn-icon" onClick={() => setEditing(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="form-group">
                <label className="form-label">{t('playlists.nameLabel')}</label>
                <input
                  type="text"
                  required
                  className="form-input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('playlists.descLabel')}</label>
                <textarea
                  className="form-textarea"
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label className="form-label">{t('playlists.coverLabel')}</label>
                <input
                  type="file"
                  accept="image/*"
                  className="form-input"
                  onChange={(e) => setEditCoverFile(e.target.files?.[0] || null)}
                />
              </div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.88rem' }}>
                <input
                  type="checkbox"
                  checked={editPublic}
                  onChange={(e) => setEditPublic(e.target.checked)}
                />
                {t('playlists.publicLabel')}
              </label>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? t('common.loading') : t('common.save')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
