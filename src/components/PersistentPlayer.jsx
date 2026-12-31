import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Heart,
  ListPlus,
  FileText,
  Maximize2,
  Minimize2,
  Radio,
  ListMusic,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { formatDuration } from '../lib/lrcParser';
import { BrandLogo } from './BrandLogo';
import logoSrc from '../assets/logo.png';

export function PersistentPlayer() {
  const {
    queue,
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    isExpanded,
    setIsExpanded,
    showLyrics,
    setShowLyrics,
    lyricsData,
    togglePlay,
    playNext,
    playPrev,
    playSong,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    setPlaylistModalSong,
  } = usePlayer();
  const { favoritesSet, toggleFavorite } = useAuth();
  const { t, lang } = useI18n();

  const [autoScrollLyrics, setAutoScrollLyrics] = useState(true);
  const activeLineRef = useRef(null);

  const activeLyricIndex = useMemo(() => {
    const lines = lyricsData?.syncedLines || [];
    if (!lines.length) return -1;
    let idx = -1;
    for (let i = 0; i < lines.length; i += 1) {
      if (currentTime >= lines[i].time) {
        idx = i;
      } else {
        break;
      }
    }
    return idx;
  }, [lyricsData, currentTime]);

  useEffect(() => {
    if (isExpanded && showLyrics && autoScrollLyrics && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIndex, isExpanded, showLyrics, autoScrollLyrics]);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const isFav = currentTrack ? favoritesSet.has(currentTrack.id) : false;
  const artistName = currentTrack?.artist?.name || currentTrack?.artist_name || 'DeckSpofy';

  return (
    <>
      {/* Persistent Compact Player Bar */}
      <div
        className="mini-player"
        role="region"
        aria-label={lang === 'en' ? 'DeckSpofy Player' : 'Reproductor DeckSpofy'}
      >
        <div className="mini-player-mobile-progress">
          <div style={{ width: `${progressPct}%` }} />
        </div>

        {/* Track Meta */}
        <div className="player-track-meta">
          <img
            src={currentTrack?.cover_url || logoSrc}
            alt={currentTrack?.title || 'DeckSpofy'}
            className="player-cover"
            onClick={() => currentTrack && setIsExpanded(true)}
          />
          <div
            style={{ minWidth: 0, flex: 1, cursor: currentTrack ? 'pointer' : 'default' }}
            onClick={() => currentTrack && setIsExpanded(true)}
          >
            <div className="media-title" style={{ fontSize: '0.9rem' }}>
              {currentTrack ? currentTrack.title : t('player.noTrack')}
            </div>
            <div className="media-meta" style={{ fontSize: '0.78rem' }}>
              {currentTrack ? artistName : t('brand.tagline')}
            </div>
          </div>

          {currentTrack && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                type="button"
                className={`btn-icon ${isFav ? 'active' : ''}`}
                onClick={() => toggleFavorite(currentTrack.id)}
                title={t('player.favorite')}
              >
                <Heart size={16} fill={isFav ? 'var(--ds-sky-blue)' : 'none'} />
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setPlaylistModalSong(currentTrack)}
                title={t('player.addToPlaylist')}
              >
                <ListPlus size={16} />
              </button>
            </div>
          )}
        </div>

        {/* Mobile Compact Right Play Controls */}
        <div className="mobile-menu-btn" style={{ alignItems: 'center', gap: 4 }}>
          {currentTrack && (
            <>
              <button
                type="button"
                className={`btn-icon ${showLyrics && isExpanded ? 'active' : ''}`}
                onClick={() => {
                  setShowLyrics(true);
                  setIsExpanded(true);
                }}
                title={t('player.viewLyrics')}
              >
                <FileText size={16} />
              </button>
              <button type="button" className="btn-icon" onClick={playPrev} aria-label={t('player.previous')}>
                <SkipBack size={18} />
              </button>
              <button
                type="button"
                className="player-play-btn"
                style={{ width: 36, height: 36 }}
                onClick={togglePlay}
                aria-label={isPlaying ? t('player.pause') : t('player.play')}
              >
                {isPlaying ? <Pause size={17} /> : <Play size={17} fill="currentColor" />}
              </button>
              <button type="button" className="btn-icon" onClick={playNext} aria-label={t('player.next')}>
                <SkipForward size={18} />
              </button>
            </>
          )}
        </div>

        {/* Desktop Center Controls & Progress */}
        <div className="player-center-desktop" style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <div className="player-controls-row">
            <button
              type="button"
              className={`btn-icon ${shuffle ? 'active' : ''}`}
              onClick={toggleShuffle}
              title={t('player.shuffle')}
            >
              <Shuffle size={16} />
            </button>
            <button type="button" className="btn-icon" onClick={playPrev} disabled={!currentTrack} title={t('player.previous')}>
              <SkipBack size={18} />
            </button>
            <button
              type="button"
              className="player-play-btn"
              onClick={togglePlay}
              disabled={!currentTrack}
              aria-label={isPlaying ? t('player.pause') : t('player.play')}
            >
              {isPlaying ? <Pause size={19} /> : <Play size={19} fill="currentColor" />}
            </button>
            <button type="button" className="btn-icon" onClick={playNext} disabled={!currentTrack} title={t('player.next')}>
              <SkipForward size={18} />
            </button>
            <button
              type="button"
              className={`btn-icon ${repeat !== 'off' ? 'active' : ''}`}
              onClick={cycleRepeat}
              title={t('player.repeat')}
            >
              {repeat === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
            </button>
          </div>

          <div className="player-progress-row">
            <span className="player-time">{formatDuration(currentTime)}</span>
            <input
              type="range"
              className="ds-range"
              min={0}
              max={duration || 100}
              step={0.25}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => seekTo(Number(e.target.value))}
              disabled={!currentTrack}
              aria-label="Playback progress"
            />
            <span className="player-time">{formatDuration(duration)}</span>
          </div>
        </div>

        {/* Desktop Right Volume, Lyrics & Expand */}
        <div className="player-right player-right-desktop">
          {currentTrack && (
            <button
              type="button"
              className={`btn btn-sm ${showLyrics && isExpanded ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => {
                setShowLyrics(true);
                setIsExpanded(true);
              }}
            >
              <FileText size={14} />
              {t('player.viewLyrics')}
            </button>
          )}

          <button type="button" className="btn-icon" onClick={toggleMute} title={t('player.volume')}>
            {isMuted || volume === 0 ? <VolumeX size={17} /> : <Volume2 size={17} />}
          </button>
          <input
            type="range"
            className="ds-range"
            style={{ width: 88 }}
            min={0}
            max={1}
            step={0.02}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label={t('player.volume')}
          />

          <button
            type="button"
            className="btn-icon"
            onClick={() => setIsExpanded(true)}
            disabled={!currentTrack}
            title={t('player.expand')}
          >
            <Maximize2 size={17} />
          </button>
        </div>
      </div>

      {/* Expanded Fullscreen Player + Lyrics */}
      {isExpanded && currentTrack && (
        <div className="expanded-player-overlay" role="dialog" aria-modal="true">
          <div className="expanded-player-header">
            <BrandLogo size="sm" showText={true} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              {currentTrack.storage_node && (
                <span className="badge">
                  <Radio size={12} /> {t('player.storageNodeBadge')} {currentTrack.storage_node}
                </span>
              )}
              <button
                type="button"
                className={`btn btn-sm ${showLyrics ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowLyrics((v) => !v)}
              >
                <FileText size={15} />
                {showLyrics ? t('player.hideLyrics') : t('player.viewLyrics')}
              </button>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setIsExpanded(false)}
                title={t('player.collapse')}
              >
                <Minimize2 size={20} />
              </button>
            </div>
          </div>

          <div className="expanded-player-body">
            {/* Left Side: Artwork + Controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <img
                src={currentTrack.cover_url || logoSrc}
                alt={currentTrack.title}
                className="expanded-artwork"
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <div style={{ minWidth: 0 }}>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>{currentTrack.title}</h2>
                  <p style={{ margin: '4px 0 0', color: 'var(--ds-text-secondary)' }}>
                    {artistName}
                    {currentTrack.album?.title ? ` · ${currentTrack.album.title}` : ''}
                  </p>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`btn-icon ${isFav ? 'active' : ''}`}
                    onClick={() => toggleFavorite(currentTrack.id)}
                    title={t('player.favorite')}
                  >
                    <Heart size={20} fill={isFav ? 'var(--ds-sky-blue)' : 'none'} />
                  </button>
                  <button
                    type="button"
                    className="btn-icon"
                    onClick={() => setPlaylistModalSong(currentTrack)}
                    title={t('player.addToPlaylist')}
                  >
                    <ListPlus size={20} />
                  </button>
                </div>
              </div>

              <div className="player-progress-row">
                <span className="player-time">{formatDuration(currentTime)}</span>
                <input
                  type="range"
                  className="ds-range"
                  min={0}
                  max={duration || 100}
                  step={0.25}
                  value={Math.min(currentTime, duration || 100)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                />
                <span className="player-time">{formatDuration(duration)}</span>
              </div>

              <div className="player-controls-row" style={{ gap: 20 }}>
                <button
                  type="button"
                  className={`btn-icon ${shuffle ? 'active' : ''}`}
                  onClick={toggleShuffle}
                >
                  <Shuffle size={20} />
                </button>
                <button type="button" className="btn-icon" onClick={playPrev}>
                  <SkipBack size={24} />
                </button>
                <button
                  type="button"
                  className="player-play-btn"
                  style={{ width: 56, height: 56 }}
                  onClick={togglePlay}
                >
                  {isPlaying ? <Pause size={26} /> : <Play size={26} fill="currentColor" />}
                </button>
                <button type="button" className="btn-icon" onClick={playNext}>
                  <SkipForward size={24} />
                </button>
                <button
                  type="button"
                  className={`btn-icon ${repeat !== 'off' ? 'active' : ''}`}
                  onClick={cycleRepeat}
                >
                  {repeat === 'one' ? <Repeat1 size={20} /> : <Repeat size={20} />}
                </button>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                <button type="button" className="btn-icon" onClick={toggleMute}>
                  {isMuted || volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                </button>
                <input
                  type="range"
                  className="ds-range"
                  style={{ maxWidth: 160 }}
                  min={0}
                  max={1}
                  step={0.02}
                  value={isMuted ? 0 : volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
              </div>

              <p style={{ margin: 0, textAlign: 'center', fontSize: '0.78rem', color: 'var(--ds-text-muted)' }}>
                {t('player.backgroundTip')}
              </p>
            </div>

            {/* Right Side: Lyrics Panel OR Queue */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {showLyrics ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <h3 style={{ fontSize: '1.1rem' }}>
                      {lyricsData.syncedLines.length > 0
                        ? t('player.syncedLyrics')
                        : t('player.plainLyrics')}
                    </h3>
                    {lyricsData.syncedLines.length > 0 && !autoScrollLyrics && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setAutoScrollLyrics(true)}
                      >
                        {t('player.syncAuto')}
                      </button>
                    )}
                  </div>

                  <div
                    className="lyrics-panel"
                    onWheel={() => lyricsData.syncedLines.length > 0 && setAutoScrollLyrics(false)}
                    onTouchMove={() => lyricsData.syncedLines.length > 0 && setAutoScrollLyrics(false)}
                  >
                    {lyricsData.syncedLines.length > 0 ? (
                      lyricsData.syncedLines.map((line, i) => {
                        const isActive = i === activeLyricIndex;
                        return (
                          <button
                            key={`${line.time}_${i}`}
                            type="button"
                            ref={isActive ? activeLineRef : null}
                            onClick={() => {
                              seekTo(line.time);
                              setAutoScrollLyrics(true);
                            }}
                            className={`lyric-line clickable ${isActive ? 'active' : ''}`}
                          >
                            {line.text}
                          </button>
                        );
                      })
                    ) : lyricsData.plainText ? (
                      <div className="lyric-plain">{lyricsData.plainText}</div>
                    ) : (
                      <div className="empty-state" style={{ margin: 'auto' }}>
                        <FileText size={28} color="var(--ds-sky-blue)" />
                        <p>{t('player.noLyricsAvailable')}</p>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <h3 style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ListMusic size={18} color="var(--ds-sky-blue)" />
                    {t('player.queue')} ({queue.length})
                  </h3>
                  <div className="lyrics-panel" style={{ gap: 8, padding: 14 }}>
                    {queue.map((item) => {
                      const active = item.id === currentTrack.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => playSong(item, queue)}
                          className={`track-row ${active ? 'active' : ''}`}
                          style={{
                            width: '100%',
                            gridTemplateColumns: '42px minmax(0, 1fr) auto',
                            textAlign: 'left',
                          }}
                        >
                          <img
                            src={item.cover_url || logoSrc}
                            alt={item.title}
                            style={{ width: 42, height: 42, borderRadius: 8, objectFit: 'cover' }}
                          />
                          <div className="track-info">
                            <span className="media-title">{item.title}</span>
                            <span className="media-meta">{item.artist?.name || item.artist_name || 'DeckSpofy'}</span>
                          </div>
                          <span className="track-duration">{formatDuration(item.duration_seconds)}</span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
