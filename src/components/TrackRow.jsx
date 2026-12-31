import { Play, Pause, Heart, ListPlus, FileText } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { formatDuration } from '../lib/lrcParser';
import logoSrc from '../assets/logo.png';

export function TrackRow({ song, index, queue, extraActions = null }) {
  const { currentTrack, isPlaying, playSong, togglePlay, setPlaylistModalSong, setIsExpanded, setShowLyrics } =
    usePlayer();
  const { favoritesSet, toggleFavorite } = useAuth();
  const { t } = useI18n();

  const isCurrent = currentTrack?.id === song.id;
  const isFav = favoritesSet.has(song.id);

  const handlePlayClick = () => {
    if (isCurrent) {
      togglePlay();
    } else {
      playSong(song, queue || [song]);
    }
  };

  const handleViewLyrics = () => {
    if (!isCurrent) {
      playSong(song, queue || [song]);
    }
    setShowLyrics(true);
    setIsExpanded(true);
  };

  return (
    <div className={`track-row ${isCurrent ? 'active' : ''}`}>
      <button
        type="button"
        onClick={handlePlayClick}
        className="btn-icon"
        aria-label={isCurrent && isPlaying ? t('player.pause') : t('player.play')}
        style={{ width: 32, height: 32 }}
      >
        {isCurrent && isPlaying ? (
          <Pause size={16} color="var(--ds-sky-blue)" />
        ) : (
          <span style={{ fontSize: '0.84rem', fontFamily: 'var(--ds-font-mono)', color: 'var(--ds-text-muted)' }}>
            {index !== undefined ? index + 1 : <Play size={14} />}
          </span>
        )}
      </button>

      <img
        src={song.cover_url || logoSrc}
        alt={song.title}
        className="track-thumb"
        loading="lazy"
        onClick={handlePlayClick}
        style={{ cursor: 'pointer' }}
      />

      <div className="track-info" onClick={handlePlayClick} style={{ cursor: 'pointer' }}>
        <div className="media-title" style={{ color: isCurrent ? 'var(--ds-sky-blue)' : undefined }}>
          {song.title}
        </div>
        <div className="media-meta">
          {song.artist?.name || song.artist_name || 'Artista'}
          {song.album?.title ? ` · ${song.album.title}` : ''}
          {song.genre ? ` · ${song.genre}` : ''}
        </div>
      </div>

      <div className="track-actions">
        <button
          type="button"
          className={`btn-icon ${isFav ? 'active' : ''}`}
          onClick={() => toggleFavorite(song.id)}
          title={t('player.favorite')}
        >
          <Heart size={16} fill={isFav ? 'var(--ds-sky-blue)' : 'none'} />
        </button>

        <button
          type="button"
          className="btn-icon"
          onClick={() => setPlaylistModalSong(song)}
          title={t('player.addToPlaylist')}
        >
          <ListPlus size={16} />
        </button>

        <button
          type="button"
          className="btn-icon"
          onClick={handleViewLyrics}
          title={t('player.viewLyrics')}
        >
          <FileText size={16} />
        </button>

        <span className="track-duration">{formatDuration(song.duration_seconds)}</span>
        {extraActions}
      </div>
    </div>
  );
}
