import { useEffect, useState } from 'react';
import { X, Plus, ListMusic, Check } from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';

export function AddToPlaylistModal() {
  const { user } = useAuth();
  const { playlistModalSong, setPlaylistModalSong } = usePlayer();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [playlists, setPlaylists] = useState([]);
  const [containingSet, setContainingSet] = useState(new Set());
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!playlistModalSong || !user) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      const { data: pls } = await supabaseMain
        .from('playlists')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (!active) return;
      setPlaylists(pls || []);

      if (pls && pls.length > 0) {
        const { data: entries } = await supabaseMain
          .from('playlist_songs')
          .select('playlist_id')
          .eq('song_id', playlistModalSong.id)
          .in(
            'playlist_id',
            pls.map((p) => p.id)
          );
        if (active) {
          setContainingSet(new Set((entries || []).map((e) => e.playlist_id)));
        }
      }
      setLoading(false);
    };

    load();
    return () => {
      active = false;
    };
  }, [playlistModalSong, user]);

  if (!playlistModalSong) return null;

  const handleToggleInPlaylist = async (playlistId) => {
    if (!user) {
      showToast(t('common.loginRequired'), 'error');
      return;
    }

    if (containingSet.has(playlistId)) {
      const { error } = await supabaseMain
        .from('playlist_songs')
        .delete()
        .eq('playlist_id', playlistId)
        .eq('song_id', playlistModalSong.id);
      if (error) {
        showToast(error.message, 'error');
        return;
      }
      setContainingSet((prev) => {
        const next = new Set(prev);
        next.delete(playlistId);
        return next;
      });
      showToast(t('playlists.removedFromPlaylist'), 'info');
    } else {
      const { data: maxPosRow } = await supabaseMain
        .from('playlist_songs')
        .select('position')
        .eq('playlist_id', playlistId)
        .order('position', { ascending: false })
        .limit(1)
        .maybeSingle();

      const nextPos = (maxPosRow?.position ?? -1) + 1;
      const { error } = await supabaseMain.from('playlist_songs').insert({
        playlist_id: playlistId,
        song_id: playlistModalSong.id,
        position: nextPos,
      });

      if (error) {
        showToast(error.message, 'error');
        return;
      }
      setContainingSet((prev) => new Set([...prev, playlistId]));
      showToast(t('playlists.addedToPlaylist'), 'success');
    }
  };

  const handleQuickCreate = async (e) => {
    e.preventDefault();
    if (!user || !newName.trim()) return;
    setCreating(true);
    try {
      const { data: created, error } = await supabaseMain
        .from('playlists')
        .insert({
          user_id: user.id,
          name: newName.trim(),
          is_public: true,
        })
        .select()
        .single();

      if (error) throw error;

      await supabaseMain.from('playlist_songs').insert({
        playlist_id: created.id,
        song_id: playlistModalSong.id,
        position: 0,
      });

      setPlaylists((prev) => [created, ...prev]);
      setContainingSet((prev) => new Set([...prev, created.id]));
      setNewName('');
      showToast(t('playlists.addedToPlaylist'), 'success');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => setPlaylistModalSong(null)}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h3>{t('playlists.addSongModalTitle')}</h3>
            <p className="page-subtitle" style={{ fontSize: '0.84rem' }}>
              {playlistModalSong.title}
            </p>
          </div>
          <button
            type="button"
            className="btn-icon"
            onClick={() => setPlaylistModalSong(null)}
            aria-label={t('common.close')}
          >
            <X size={18} />
          </button>
        </div>

        {!user ? (
          <p style={{ color: 'var(--ds-text-secondary)' }}>{t('common.loginRequired')}</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <form onSubmit={handleQuickCreate} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="form-input"
                placeholder={t('playlists.nameLabel')}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
              />
              <button type="submit" className="btn btn-primary btn-sm" disabled={creating || !newName.trim()}>
                <Plus size={16} />
                {t('playlists.createNew')}
              </button>
            </form>

            {loading ? (
              <p style={{ color: 'var(--ds-text-secondary)' }}>{t('common.loading')}</p>
            ) : playlists.length === 0 ? (
              <p style={{ color: 'var(--ds-text-secondary)', fontSize: '0.9rem' }}>
                {t('playlists.emptySongs')}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {playlists.map((pl) => {
                  const has = containingSet.has(pl.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => handleToggleInPlaylist(pl.id)}
                      className="glass-subtle"
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '12px 14px',
                        borderColor: has ? 'var(--ds-sky-blue)' : undefined,
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <ListMusic size={18} color="var(--ds-sky-blue)" />
                        <span style={{ fontWeight: 600 }}>{pl.name}</span>
                      </span>
                      {has && <Check size={18} color="var(--ds-success)" />}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
