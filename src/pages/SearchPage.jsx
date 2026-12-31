import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search as SearchIcon, Disc3, Mic2, ListMusic, User, Play } from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { usePlayer } from '../context/PlayerContext';
import { useI18n } from '../context/I18nContext';
import { TrackRow } from '../components/TrackRow';
import { SkeletonRows } from '../components/SkeletonGrid';
import logoSrc from '../assets/logo.png';

export function SearchPage() {
  const { t } = useI18n();
  const { playSong } = usePlayer();
  const [searchParams, setSearchParams] = useSearchParams();

  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [activeTab, setActiveTab] = useState('all');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({
    songs: [],
    artists: [],
    albums: [],
    playlists: [],
    users: [],
  });

  useEffect(() => {
    const paramQ = searchParams.get('q') || '';
    if (paramQ !== query) {
      setQuery(paramQ);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults({ songs: [], artists: [], albums: [], playlists: [], users: [] });
      setLoading(false);
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      const pattern = `%${trimmed}%`;

      const [songsRes, artistsRes, albumsRes, playlistsRes, usersRes] = await Promise.all([
        supabaseMain
          .from('songs')
          .select('*, artist:artists(*), album:albums(*)')
          .eq('status', 'approved')
          .or(`title.ilike.${pattern},genre.ilike.${pattern}`)
          .limit(20),
        supabaseMain
          .from('artists')
          .select('*')
          .ilike('name', pattern)
          .limit(12),
        supabaseMain
          .from('albums')
          .select('*, artist:artists(*)')
          .ilike('title', pattern)
          .limit(12),
        supabaseMain
          .from('playlists')
          .select('*')
          .eq('is_public', true)
          .ilike('name', pattern)
          .limit(12),
        supabaseMain
          .from('public_profiles')
          .select('*')
          .eq('privacy_public_profile', true)
          .or(`name.ilike.${pattern},username.ilike.${pattern}`)
          .limit(12),
      ]);

      if (active) {
        setResults({
          songs: songsRes.data || [],
          artists: artistsRes.data || [],
          albums: albumsRes.data || [],
          playlists: playlistsRes.data || [],
          users: usersRes.data || [],
        });
        setLoading(false);
      }
    }, 260);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const handleInputChange = (val) => {
    setQuery(val);
    if (val.trim()) {
      setSearchParams({ q: val }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const totalMatches =
    results.songs.length +
    results.artists.length +
    results.albums.length +
    results.playlists.length +
    results.users.length;

  const tabs = [
    { key: 'all', label: t('search.all') },
    { key: 'songs', label: `${t('search.songs')} (${results.songs.length})` },
    { key: 'artists', label: `${t('search.artists')} (${results.artists.length})` },
    { key: 'albums', label: `${t('search.albums')} (${results.albums.length})` },
    { key: 'playlists', label: `${t('search.playlists')} (${results.playlists.length})` },
    { key: 'users', label: `${t('search.users')} (${results.users.length})` },
  ];

  const handlePlayAlbum = async (albumId) => {
    const { data } = await supabaseMain
      .from('songs')
      .select('*, artist:artists(*), album:albums(*)')
      .eq('album_id', albumId)
      .eq('status', 'approved');
    if (data && data.length > 0) playSong(data[0], data);
  };

  const handlePlayArtist = async (artistId) => {
    const { data } = await supabaseMain
      .from('songs')
      .select('*, artist:artists(*), album:albums(*)')
      .eq('artist_id', artistId)
      .eq('status', 'approved');
    if (data && data.length > 0) playSong(data[0], data);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('search.title')}</h1>
          <p className="page-subtitle">{t('search.subtitle')}</p>
        </div>
      </div>

      <div style={{ position: 'relative', marginBottom: 20 }}>
        <SearchIcon size={18} style={{ position: 'absolute', left: 16, top: 14, color: 'var(--ds-text-muted)' }} />
        <input
          type="search"
          className="form-input"
          style={{ paddingLeft: 44, borderRadius: 999 }}
          placeholder={t('search.placeholder')}
          value={query}
          onChange={(e) => handleInputChange(e.target.value)}
          autoFocus
        />
      </div>

      {query.trim() && (
        <div className="tab-bar">
          {tabs.map((tb) => (
            <button
              key={tb.key}
              type="button"
              className={`tab-pill ${activeTab === tb.key ? 'active' : ''}`}
              onClick={() => setActiveTab(tb.key)}
            >
              {tb.label}
            </button>
          ))}
        </div>
      )}

      {!query.trim() ? (
        <div className="empty-state">
          <SearchIcon size={32} color="var(--ds-sky-blue)" />
          <p>{t('search.typeToStart')}</p>
        </div>
      ) : loading ? (
        <SkeletonRows count={5} />
      ) : totalMatches === 0 ? (
        <div className="empty-state">
          <p>{t('search.noResults')}</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 26 }}>
          {(activeTab === 'all' || activeTab === 'songs') && results.songs.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>{t('search.songs')}</h2>
              </div>
              <div className="track-list">
                {results.songs.map((s, idx) => (
                  <TrackRow key={s.id} song={s} index={idx} queue={results.songs} />
                ))}
              </div>
            </section>
          )}

          {(activeTab === 'all' || activeTab === 'artists') && results.artists.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <Mic2 size={18} color="var(--ds-sky-blue)" />
                  {t('search.artists')}
                </h2>
              </div>
              <div className="card-grid">
                {results.artists.map((a) => (
                  <div
                    key={a.id}
                    className="media-card"
                    onClick={() => handlePlayArtist(a.id)}
                    style={{ cursor: 'pointer', textAlign: 'center' }}
                  >
                    <div className="media-cover-wrap round">
                      <img src={a.avatar_url || logoSrc} alt={a.name} className="media-cover" />
                      <span className="media-play-fab">
                        <Play size={16} fill="currentColor" />
                      </span>
                    </div>
                    <div className="media-title">{a.name}</div>
                    <div className="media-meta">{(a.genres || []).join(', ')}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {(activeTab === 'all' || activeTab === 'albums') && results.albums.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <Disc3 size={18} color="var(--ds-sky-blue)" />
                  {t('search.albums')}
                </h2>
              </div>
              <div className="card-grid">
                {results.albums.map((alb) => (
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
            </section>
          )}

          {(activeTab === 'all' || activeTab === 'playlists') && results.playlists.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <ListMusic size={18} color="var(--ds-sky-blue)" />
                  {t('search.playlists')}
                </h2>
              </div>
              <div className="card-grid">
                {results.playlists.map((pl) => (
                  <Link key={pl.id} to={`/playlists/${pl.id}`} className="media-card">
                    <div className="media-cover-wrap">
                      <img src={pl.cover_url || logoSrc} alt={pl.name} className="media-cover" />
                    </div>
                    <div className="media-title">{pl.name}</div>
                    <div className="media-meta">{pl.description || t('playlists.publicBadge')}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {(activeTab === 'all' || activeTab === 'users') && results.users.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <User size={18} color="var(--ds-sky-blue)" />
                  {t('search.users')}
                </h2>
              </div>
              <div className="card-grid">
                {results.users.map((u) => (
                  <Link key={u.id} to={`/profile/${u.username}`} className="media-card" style={{ textAlign: 'center' }}>
                    <div className="media-cover-wrap round">
                      <img src={u.avatar_url || logoSrc} alt={u.name} className="media-cover" />
                    </div>
                    <div className="media-title">{u.name}</div>
                    <div className="media-meta">@{u.username}</div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
