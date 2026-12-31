import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Flame,
  Sparkles,
  Disc3,
  Mic2,
  ListMusic,
  History,
  TrendingUp,
  Play,
  Bookmark,
  BookmarkCheck,
  Search,
  X,
} from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useI18n } from '../context/I18nContext';
import { BrandLogo } from '../components/BrandLogo';
import { SongCard } from '../components/SongCard';
import { TrackRow } from '../components/TrackRow';
import { SkeletonCards } from '../components/SkeletonGrid';
import logoSrc from '../assets/logo.png';

export function HomePage() {
  const { user, savedAlbumsSet, followedArtistsSet, toggleSaveAlbum, toggleFollowArtist } = useAuth();
  const { playSong } = usePlayer();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [popularSongs, setPopularSongs] = useState([]);
  const [newSongs, setNewSongs] = useState([]);
  const [trendingSongs, setTrendingSongs] = useState([]);
  const [recommendedSongs, setRecommendedSongs] = useState([]);
  const [albums, setAlbums] = useState([]);
  const [artists, setArtists] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [recentHistory, setRecentHistory] = useState([]);

  const [selectedAlbum, setSelectedAlbum] = useState(null);
  const [albumSongs, setAlbumSongs] = useState([]);
  const [selectedArtist, setSelectedArtist] = useState(null);
  const [artistSongs, setArtistSongs] = useState([]);

  useEffect(() => {
    let active = true;

    const loadHome = async () => {
      setLoading(true);
      const songSelect = '*, artist:artists(*), album:albums(*)';

      const [popRes, newRes, albRes, artRes, plRes] = await Promise.all([
        supabaseMain
          .from('songs')
          .select(songSelect)
          .eq('status', 'approved')
          .order('play_count', { ascending: false })
          .limit(12),
        supabaseMain
          .from('songs')
          .select(songSelect)
          .eq('status', 'approved')
          .order('created_at', { ascending: false })
          .limit(12),
        supabaseMain
          .from('albums')
          .select('*, artist:artists(*)')
          .order('created_at', { ascending: false })
          .limit(10),
        supabaseMain
          .from('artists')
          .select('*')
          .order('verified', { ascending: false })
          .order('created_at', { ascending: false })
          .limit(10),
        supabaseMain
          .from('playlists')
          .select('*')
          .eq('is_public', true)
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      if (!active) return;

      const pop = popRes.data || [];
      const newest = newRes.data || [];

      setPopularSongs(pop);
      setNewSongs(newest);

      // Trending: featured or high play velocity
      const trend = [...pop].sort((a, b) => Number(b.is_featured) - Number(a.is_featured) || b.play_count - a.play_count);
      setTrendingSongs(trend.slice(0, 10));

      // Recommendations: combine newest & popular uniquely
      const recMap = new Map();
      [...newest, ...pop].forEach((s) => recMap.set(s.id, s));
      setRecommendedSongs(Array.from(recMap.values()).slice(0, 10));

      setAlbums(albRes.data || []);
      setArtists(artRes.data || []);
      setPlaylists(plRes.data || []);

      if (user) {
        const { data: histRows } = await supabaseMain
          .from('listening_history')
          .select('id, played_at, song:songs(*, artist:artists(*), album:albums(*))')
          .eq('user_id', user.id)
          .order('played_at', { ascending: false })
          .limit(16);

        if (active) {
          const seen = new Set();
          const uniqueSongs = [];
          (histRows || []).forEach((h) => {
            if (h.song && !seen.has(h.song.id)) {
              seen.add(h.song.id);
              uniqueSongs.push(h.song);
            }
          });
          setRecentHistory(uniqueSongs.slice(0, 8));
        }
      } else {
        setRecentHistory([]);
      }

      if (active) setLoading(false);
    };

    loadHome();
    return () => {
      active = false;
    };
  }, [user]);

  const openAlbumModal = async (album) => {
    setSelectedAlbum(album);
    const { data } = await supabaseMain
      .from('songs')
      .select('*, artist:artists(*), album:albums(*)')
      .eq('album_id', album.id)
      .eq('status', 'approved')
      .order('created_at', { ascending: true });
    setAlbumSongs(data || []);
  };

  const openArtistModal = async (artist) => {
    setSelectedArtist(artist);
    const { data } = await supabaseMain
      .from('songs')
      .select('*, artist:artists(*), album:albums(*)')
      .eq('artist_id', artist.id)
      .eq('status', 'approved')
      .order('play_count', { ascending: false });
    setArtistSongs(data || []);
  };

  const handleHeroSearch = (e) => {
    e.preventDefault();
    navigate(`/search?q=${encodeURIComponent(searchInput.trim())}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {/* Hero Banner with Official DeckSpofy Logo */}
      <section
        className="glass-panel"
        style={{
          padding: '28px 26px',
          background:
            'linear-gradient(135deg, rgba(7, 55, 91, 0.72) 0%, rgba(20, 84, 135, 0.48) 55%, rgba(11, 25, 40, 0.9) 100%)',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 24,
        }}
      >
        <div style={{ maxWidth: 620, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <BrandLogo size="lg" showText={true} />
          <h1 className="page-title" style={{ marginTop: 4 }}>
            {t('home.heroTitle')}
          </h1>
          <p className="page-subtitle" style={{ fontSize: '0.98rem' }}>
            {t('home.heroDesc')}
          </p>

          <form onSubmit={handleHeroSearch} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
            <div style={{ position: 'relative', flex: '1 1 260px' }}>
              <Search size={17} style={{ position: 'absolute', left: 14, top: 13, color: 'var(--ds-text-muted)' }} />
              <input
                type="search"
                className="form-input"
                style={{ paddingLeft: 42, borderRadius: 999 }}
                placeholder={t('home.quickSearchPlaceholder')}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              {t('nav.search')}
            </button>
          </form>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link to="/explore" className="btn btn-secondary">
            {t('nav.explore')}
          </Link>
          <Link to="/artists" className="btn btn-primary">
            {t('home.goToArtists')}
          </Link>
        </div>
      </section>

      {loading ? (
        <div style={{ marginTop: 20 }}>
          <SkeletonCards count={6} />
        </div>
      ) : (
        <>
          {/* Recently Played */}
          {recentHistory.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <History size={20} color="var(--ds-sky-blue)" />
                  {t('home.recentlyPlayed')}
                </h2>
                <Link to="/library" className="section-link">
                  {t('nav.library')}
                </Link>
              </div>
              <div className="card-grid">
                {recentHistory.map((song) => (
                  <SongCard key={song.id} song={song} queue={recentHistory} />
                ))}
              </div>
            </section>
          )}

          {/* Popular Songs */}
          <section>
            <div className="section-heading">
              <h2>
                <Flame size={20} color="var(--ds-sky-blue)" />
                {t('home.popularSongs')}
              </h2>
              <Link to="/explore" className="section-link">
                {t('nav.explore')}
              </Link>
            </div>
            {popularSongs.length === 0 ? (
              <div className="empty-state">
                <BrandLogo size="lg" showText={false} />
                <h3>{t('home.noMusicYet')}</h3>
                <p>{t('home.noMusicHint')}</p>
                <Link to="/artists" className="btn btn-primary btn-sm">
                  {t('home.goToArtists')}
                </Link>
              </div>
            ) : (
              <div className="card-grid">
                {popularSongs.map((song) => (
                  <SongCard key={song.id} song={song} queue={popularSongs} />
                ))}
              </div>
            )}
          </section>

          {/* Recommendations */}
          {recommendedSongs.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <Sparkles size={20} color="var(--ds-sky-blue)" />
                  {t('home.recommendations')}
                </h2>
              </div>
              <div className="card-grid">
                {recommendedSongs.map((song) => (
                  <SongCard key={song.id} song={song} queue={recommendedSongs} />
                ))}
              </div>
            </section>
          )}

          {/* New Music */}
          {newSongs.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <Disc3 size={20} color="var(--ds-sky-blue)" />
                  {t('home.newMusic')}
                </h2>
              </div>
              <div className="card-grid">
                {newSongs.map((song) => (
                  <SongCard key={song.id} song={song} queue={newSongs} />
                ))}
              </div>
            </section>
          )}

          {/* Trending List */}
          {trendingSongs.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <TrendingUp size={20} color="var(--ds-sky-blue)" />
                  {t('home.trending')}
                </h2>
              </div>
              <div className="track-list">
                {trendingSongs.slice(0, 6).map((song, idx) => (
                  <TrackRow key={song.id} song={song} index={idx} queue={trendingSongs} />
                ))}
              </div>
            </section>
          )}

          {/* Featured Albums */}
          {albums.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <Disc3 size={20} color="var(--ds-sky-blue)" />
                  {t('home.featuredAlbums')}
                </h2>
              </div>
              <div className="card-grid">
                {albums.map((album) => (
                  <div
                    key={album.id}
                    className="media-card"
                    onClick={() => openAlbumModal(album)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div className="media-cover-wrap">
                      <img src={album.cover_url || logoSrc} alt={album.title} className="media-cover" />
                    </div>
                    <div className="media-title">{album.title}</div>
                    <div className="media-meta">{album.artist?.name || album.genre}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Popular Artists */}
          {artists.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <Mic2 size={20} color="var(--ds-sky-blue)" />
                  {t('home.popularArtists')}
                </h2>
                <Link to="/artists" className="section-link">
                  {t('nav.artists')}
                </Link>
              </div>
              <div className="card-grid">
                {artists.map((artist) => (
                  <div
                    key={artist.id}
                    className="media-card"
                    onClick={() => openArtistModal(artist)}
                    style={{ cursor: 'pointer', textAlign: 'center' }}
                  >
                    <div className="media-cover-wrap round">
                      <img src={artist.avatar_url || logoSrc} alt={artist.name} className="media-cover" />
                    </div>
                    <div className="media-title">{artist.name}</div>
                    <div className="media-meta">{(artist.genres || []).join(', ') || t('nav.artists')}</div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recommended Public Playlists */}
          {playlists.length > 0 && (
            <section>
              <div className="section-heading">
                <h2>
                  <ListMusic size={20} color="var(--ds-sky-blue)" />
                  {t('home.recommendedPlaylists')}
                </h2>
                <Link to="/playlists" className="section-link">
                  {t('nav.playlists')}
                </Link>
              </div>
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
            </section>
          )}
        </>
      )}

      {/* Album Detail Modal */}
      {selectedAlbum && (
        <div className="modal-backdrop" onClick={() => setSelectedAlbum(null)}>
          <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <img
                  src={selectedAlbum.cover_url || logoSrc}
                  alt={selectedAlbum.title}
                  style={{ width: 68, height: 68, borderRadius: 12, objectFit: 'cover' }}
                />
                <div>
                  <h3>{selectedAlbum.title}</h3>
                  <p className="page-subtitle">
                    {selectedAlbum.artist?.name} · {selectedAlbum.genre}
                  </p>
                </div>
              </div>
              <button type="button" className="btn-icon" onClick={() => setSelectedAlbum(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              {albumSongs.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => playSong(albumSongs[0], albumSongs)}
                >
                  <Play size={15} fill="currentColor" />
                  {t('player.play')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => toggleSaveAlbum(selectedAlbum.id)}
              >
                {savedAlbumsSet.has(selectedAlbum.id) ? (
                  <>
                    <BookmarkCheck size={15} /> {t('common.yes')}
                  </>
                ) : (
                  <>
                    <Bookmark size={15} /> {t('library.savedAlbums')}
                  </>
                )}
              </button>
            </div>

            <div className="track-list">
              {albumSongs.map((s, idx) => (
                <TrackRow key={s.id} song={s} index={idx} queue={albumSongs} />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Artist Detail Modal */}
      {selectedArtist && (
        <div className="modal-backdrop" onClick={() => setSelectedArtist(null)}>
          <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                <img
                  src={selectedArtist.avatar_url || logoSrc}
                  alt={selectedArtist.name}
                  style={{ width: 68, height: 68, borderRadius: '50%', objectFit: 'cover' }}
                />
                <div>
                  <h3>{selectedArtist.name}</h3>
                  <p className="page-subtitle">{selectedArtist.bio || (selectedArtist.genres || []).join(', ')}</p>
                </div>
              </div>
              <button type="button" className="btn-icon" onClick={() => setSelectedArtist(null)}>
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', gap: 10, marginBottom: 16 }}>
              {artistSongs.length > 0 && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => playSong(artistSongs[0], artistSongs)}
                >
                  <Play size={15} fill="currentColor" />
                  {t('player.play')}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => toggleFollowArtist(selectedArtist.id)}
              >
                {followedArtistsSet.has(selectedArtist.id) ? t('community.following') : t('community.follow')}
              </button>
            </div>

            <div className="track-list">
              {artistSongs.map((s, idx) => (
                <TrackRow key={s.id} song={s} index={idx} queue={artistSongs} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
