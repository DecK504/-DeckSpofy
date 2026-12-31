import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Library, Heart, ListMusic, Disc3, Mic2, History, Play } from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useI18n } from '../context/I18nContext';
import { TrackRow } from '../components/TrackRow';
import { SkeletonRows } from '../components/SkeletonGrid';
import logoSrc from '../assets/logo.png';

export function LibraryPage() {
  const { user } = useAuth();
  const { playSong } = usePlayer();
  const { t } = useI18n();

  const [tab, setTab] = useState('favorites');
  const [loading, setLoading] = useState(true);
  const [favorites, setFavorites] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [artists, setArtists] = useState([]);
  const [history, setHistory] = useState([]);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;

    const loadLibrary = async () => {
      setLoading(true);
      const [favRes, plRes, albRes, artRes, histRes] = await Promise.all([
        supabaseMain
          .from('favorites')
          .select('created_at, song:songs(*, artist:artists(*), album:albums(*))')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabaseMain
          .from('playlists')
          .select('*')
          .eq('user_id', user.id)
          .order('updated_at', { ascending: false }),
        supabaseMain
          .from('saved_albums')
          .select('created_at, album:albums(*, artist:artists(*))')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabaseMain
          .from('followed_artists')
          .select('created_at, artist:artists(*)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
        supabaseMain
          .from('listening_history')
          .select('id, played_at, song:songs(*, artist:artists(*), album:albums(*))')
          .eq('user_id', user.id)
          .order('played_at', { ascending: false })
          .limit(35),
      ]);

      if (!active) return;
      setFavorites((favRes.data || []).map((r) => r.song).filter(Boolean));
      setPlaylists(plRes.data || []);
      setAlbums((albRes.data || []).map((r) => r.album).filter(Boolean));
      setArtists((artRes.data || []).map((r) => r.artist).filter(Boolean));
      setHistory((histRes.data || []).map((r) => r.song).filter(Boolean));
      setLoading(false);
    };

    loadLibrary();
    return () => {
      active = false;
    };
  }, [user]);

  if (!user) {
    return (
      <div className="empty-state">
        <Library size={36} color="var(--ds-sky-blue)" />
        <h2>{t('library.title')}</h2>
        <p>{t('common.loginRequired')}</p>
        <Link to="/login" className="btn btn-primary">
          {t('nav.login')}
        </Link>
      </div>
    );
  }

  const tabs = [
    { key: 'favorites', label: t('library.favorites'), icon: Heart, count: favorites.length },
    { key: 'playlists', label: t('library.playlists'), icon: ListMusic, count: playlists.length },
    { key: 'albums', label: t('library.savedAlbums'), icon: Disc3, count: albums.length },
    { key: 'artists', label: t('library.followedArtists'), icon: Mic2, count: artists.length },
    { key: 'history', label: t('library.history'), icon: History, count: history.length },
  ];

  const handlePlayAlbum = async (albumId) => {
    const { data } = await supabaseMain
      .from('songs')
      .select('*, artist:artists(*), album:albums(*)')
      .eq('album_id', albumId)
      .eq('status', 'approved');
    if (data?.length) playSong(data[0], data);
  };

  const handlePlayArtist = async (artistId) => {
    const { data } = await supabaseMain
      .from('songs')
      .select('*, artist:artists(*), album:albums(*)')
      .eq('artist_id', artistId)
      .eq('status', 'approved');
    if (data?.length) playSong(data[0], data);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('library.title')}</h1>
          <p className="page-subtitle">{t('library.subtitle')}</p>
        </div>
      </div>

      <div className="tab-bar">
        {tabs.map((tb) => {
          const Icon = tb.icon;
          return (
            <button
              key={tb.key}
              type="button"
              className={`tab-pill ${tab === tb.key ? 'active' : ''}`}
              onClick={() => setTab(tb.key)}
            >
              <Icon size={15} />
              {tb.label} ({tb.count})
            </button>
          );
        })}
      </div>

      {loading ? (
        <SkeletonRows count={5} />
      ) : (
        <>
          {tab === 'favorites' &&
            (favorites.length === 0 ? (
              <div className="empty-state">
                <p>{t('library.emptyFavorites')}</p>
              </div>
            ) : (
              <div className="track-list">
                {favorites.map((s, idx) => (
                  <TrackRow key={s.id} song={s} index={idx} queue={favorites} />
                ))}
              </div>
            ))}

          {tab === 'playlists' &&
            (playlists.length === 0 ? (
              <div className="empty-state">
                <p>{t('playlists.emptySongs')}</p>
                <Link to="/playlists" className="btn btn-primary btn-sm">
                  {t('playlists.createNew')}
                </Link>
              </div>
            ) : (
              <div className="card-grid">
                {playlists.map((pl) => (
                  <Link key={pl.id} to={`/playlists/${pl.id}`} className="media-card">
                    <div className="media-cover-wrap">
                      <img src={pl.cover_url || logoSrc} alt={pl.name} className="media-cover" />
                    </div>
                    <div className="media-title">{pl.name}</div>
                    <div className="media-meta">
                      {pl.is_public ? t('playlists.publicBadge') : t('playlists.privateBadge')}
                    </div>
                  </Link>
                ))}
              </div>
            ))}

          {tab === 'albums' &&
            (albums.length === 0 ? (
              <div className="empty-state">
                <p>{t('library.emptyAlbums')}</p>
              </div>
            ) : (
              <div className="card-grid">
                {albums.map((alb) => (
                  <div
                    key={alb.id}
                    className="media-card"
                    onClick={() => handlePlayAlbum(alb.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="media-cover-wrap">
                      <img src={alb.cover_url || logoSrc} alt={alb.title} className="media-cover" />
                      <span className="media-play-fab">
                        <Play size={16} fill="currentColor" />
                      </span>
                    </div>
                    <div className="media-title">{alb.title}</div>
                    <div className="media-meta">{alb.artist?.name || alb.genre}</div>
                  </div>
                ))}
              </div>
            ))}

          {tab === 'artists' &&
            (artists.length === 0 ? (
              <div className="empty-state">
                <p>{t('library.emptyArtists')}</p>
              </div>
            ) : (
              <div className="card-grid">
                {artists.map((art) => (
                  <div
                    key={art.id}
                    className="media-card"
                    onClick={() => handlePlayArtist(art.id)}
                    style={{ cursor: 'pointer', textAlign: 'center' }}
                  >
                    <div className="media-cover-wrap round">
                      <img src={art.avatar_url || logoSrc} alt={art.name} className="media-cover" />
                    </div>
                    <div className="media-title">{art.name}</div>
                    <div className="media-meta">{(art.genres || []).join(', ')}</div>
                  </div>
                ))}
              </div>
            ))}

          {tab === 'history' &&
            (history.length === 0 ? (
              <div className="empty-state">
                <p>{t('library.emptyHistory')}</p>
              </div>
            ) : (
              <div className="track-list">
                {history.map((s, idx) => (
                  <TrackRow key={`${s.id}_${idx}`} song={s} index={idx} queue={history} />
                ))}
              </div>
            ))}
        </>
      )}
    </div>
  );
}
