import { Play, Pause, Heart, ListPlus } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import logoSrc from '../assets/logo.png';

export function SongCard({ song, queue }) {
  const { currentTrack, isPlaying, playSong, togglePlay, setPlaylistModalSong } = usePlayer();
  const { favoritesSet, toggleFavorite } = useAuth();
  const { t } = useI18n();

  const isCurrent = currentTrack?.id === song.id;
  const isFav = favoritesSet.has(song.id);

  const handlePlay = (e) => {
    e.stopPropagation();
    if (isCurrent) {
      togglePlay();
    } else {
      playSong(song, queue || [song]);
    }
  };

  return (
    <div className="media-card" onClick={handlePlay} style={{ cursor: 'pointer' }}>
      <div className="media-cover-wrap">
        <img
          src={song.cover_url || logoSrc}
          alt={song.title}
          className="media-cover"
          loading="lazy"
        />
        <button
          type="button"
          onClick={handlePlay}
          className={`media-play-fab ${isCurrent && isPlaying ? 'playing' : ''}`}
          aria-label={isCurrent && isPlaying ? t('player.pause') : t('player.play')}
        >
          {isCurrent && isPlaying ? <Pause size={18} /> : <Play size={18} fill="currentColor" />}
        </button>
      </div>

      <div className="media-title" title={song.title}>
        {song.title}
      </div>
      <div className="media-meta" title={song.artist?.name || ''}>
        {song.artist?.name || song.artist_name || 'DeckSpofy'}
      </div>

      <div
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 }}
        onClick={(e) => e.stopPropagation()}
      >
        <span className="badge" style={{ fontSize: '0.68rem', padding: '2px 8px' }}>
          {song.genre || 'Music'}
        </span>
        <div style={{ display: 'flex', gap: 2 }}>
          <button
            type="button"
            className={`btn-icon ${isFav ? 'active' : ''}`}
            style={{ width: 28, height: 28 }}
            onClick={() => toggleFavorite(song.id)}
            title={t('player.favorite')}
          >
            <Heart size={14} fill={isFav ? 'var(--ds-sky-blue)' : 'none'} />
          </button>
          <button
            type="button"
            className="btn-icon"
            style={{ width: 28, height: 28 }}
            onClick={() => setPlaylistModalSong(song)}
            title={t('player.addToPlaylist')}
          >
            <ListPlus size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
