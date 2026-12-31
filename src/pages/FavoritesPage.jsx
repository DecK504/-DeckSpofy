import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, Play, Shuffle } from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useI18n } from '../context/I18nContext';
import { TrackRow } from '../components/TrackRow';
import { SkeletonRows } from '../components/SkeletonGrid';

export function FavoritesPage() {
  const { user, favoritesSet } = useAuth();
  const { playSong } = usePlayer();
  const { t } = useI18n();

  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    const load = async () => {
      setLoading(true);
      const { data } = await supabaseMain
        .from('favorites')
        .select('created_at, song:songs(*, artist:artists(*), album:albums(*))')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (active) {
        setSongs((data || []).map((r) => r.song).filter(Boolean));
        setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user, favoritesSet.size]);

  if (!user) {
    return (
      <div className="empty-state">
        <Heart size={36} color="var(--ds-sky-blue)" />
        <h2>{t('nav.favorites')}</h2>
        <p>{t('common.loginRequired')}</p>
        <Link to="/login" className="btn btn-primary">
          {t('nav.login')}
        </Link>
      </div>
    );
  }

  const filtered = songs.filter(
    (s) =>
      !filter.trim() ||
      s.title.toLowerCase().includes(filter.toLowerCase()) ||
      (s.artist?.name || '').toLowerCase().includes(filter.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Heart size={26} color="var(--ds-sky-blue)" fill="var(--ds-sky-blue)" />
            {t('nav.favorites')} ({songs.length})
          </h1>
        </div>
        {songs.length > 0 && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => playSong(songs[0], songs)}>
              <Play size={15} fill="currentColor" />
              {t('player.play')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const shuffled = [...songs].sort(() => Math.random() - 0.5);
                playSong(shuffled[0], shuffled);
              }}
            >
              <Shuffle size={15} />
              {t('player.shuffle')}
            </button>
          </div>
        )}
      </div>

      {songs.length > 0 && (
        <input
          type="search"
          className="form-input"
          style={{ maxWidth: 360, marginBottom: 16 }}
          placeholder={t('common.search')}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      )}

      {loading ? (
        <SkeletonRows count={5} />
      ) : filtered.length === 0 ? (
        <div className="empty-state">
          <p>{t('library.emptyFavorites')}</p>
        </div>
      ) : (
        <div className="track-list">
          {filtered.map((s, idx) => (
            <TrackRow key={s.id} song={s} index={idx} queue={filtered} />
          ))}
        </div>
      )}
    </div>
  );
}
