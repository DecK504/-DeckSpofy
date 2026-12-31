import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabaseMain } from '../lib/supabaseClients';
import { signAudio } from '../lib/secureAudio';
import { parseLrc } from '../lib/lrcParser';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const audioRef = useRef(null);
  const countedTrackRef = useRef(null);
  const lyricsReqRef = useRef(null);
  const playReqRef = useRef(0);

  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(() => {
    const saved = localStorage.getItem('deckspofy_vol');
    return saved !== null ? Math.min(1, Math.max(0, Number(saved))) : 0.85;
  });
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'

  const [isExpanded, setIsExpanded] = useState(false);
  const [showLyrics, setShowLyrics] = useState(false);
  const [lyricsData, setLyricsData] = useState({ plainText: '', syncedLines: [] });
  const [playlistModalSong, setPlaylistModalSong] = useState(null);

  const currentTrack = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  // Keep refs updated for MediaSession & audio callbacks
  const stateRef = useRef({});
  stateRef.current = { queue, currentIndex, shuffle, repeat, isPlaying, duration };

  const loadLyrics = useCallback(async (songId) => {
    lyricsReqRef.current = songId;
    setLyricsData({ plainText: '', syncedLines: [] });
    if (!songId) {
      setLyricsData({ plainText: '', syncedLines: [] });
      return;
    }
    const { data } = await supabaseMain
      .from('lyrics')
      .select('plain_text, synced_lrc')
      .eq('song_id', songId)
      .maybeSingle();
    if (lyricsReqRef.current !== songId) return;

    const syncedLines = parseLrc(data?.synced_lrc || '');
    setLyricsData({
      plainText: data?.plain_text || '',
      syncedLines,
    });
  }, []);

  const startPlaybackAt = useCallback(
    (track, nextQueue, nextIndex) => {
      const audio = audioRef.current;
      if (!audio || !track?.audio_url) return;

      setQueue(nextQueue);
      setCurrentIndex(nextIndex);
      setCurrentTime(0);
      setDuration(track.duration_seconds || 0);
      countedTrackRef.current = null;

      audio.volume = isMuted ? 0 : volume;
      const req = ++playReqRef.current;
      audio.pause();
      signAudio(track.audio_url)
        .then((src) => {
          if (req !== playReqRef.current) return;
          if (audio.src !== src) audio.src = src;
          const next = nextQueue[(nextIndex + 1) % nextQueue.length];
          if (next?.audio_url) signAudio(next.audio_url).catch(() => {});
          return audio.play();
        })
        .catch(() => setIsPlaying(false));

      loadLyrics(track.id);
    },
    [isMuted, volume, loadLyrics]
  );

  const playSong = useCallback(
    (song, trackList = null) => {
      const list = Array.isArray(trackList) && trackList.length > 0 ? trackList : [song];
      const idx = list.findIndex((s) => s.id === song.id);
      const targetIndex = idx >= 0 ? idx : 0;
      startPlaybackAt(list[targetIndex], list, targetIndex);
    },
    [startPlaybackAt]
  );

  const togglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [currentTrack]);

  const playNext = useCallback((auto) => {
    const { queue: q, currentIndex: idx, shuffle: shuf, repeat: rep } = stateRef.current;
    if (!q.length) return;

    if (rep === 'one' && auto === true) {
      const audio = audioRef.current;
      if (audio) {
        audio.currentTime = 0;
        audio.play().catch(() => {});
      }
      return;
    }

    let nextIdx = idx + 1;
    if (shuf && q.length > 1) {
      let randIdx = idx;
      while (randIdx === idx) {
        randIdx = Math.floor(Math.random() * q.length);
      }
      nextIdx = randIdx;
    } else if (nextIdx >= q.length) {
      if (rep === 'all') {
        nextIdx = 0;
      } else {
        return;
      }
    }

    startPlaybackAt(q[nextIdx], q, nextIdx);
  }, [startPlaybackAt]);

  const playPrev = useCallback(() => {
    const { queue: q, currentIndex: idx } = stateRef.current;
    const audio = audioRef.current;
    if (!q.length || !audio) return;

    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }

    const prevIdx = idx - 1 >= 0 ? idx - 1 : q.length - 1;
    startPlaybackAt(q[prevIdx], q, prevIdx);
  }, [startPlaybackAt]);

  const seekTo = useCallback((seconds) => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, Math.min(seconds, audio.duration || seconds));
    audio.currentTime = target;
    setCurrentTime(target);
  }, []);

  const setVolume = useCallback(
    (val) => {
      const clamped = Math.min(1, Math.max(0, Number(val)));
      setVolumeState(clamped);
      localStorage.setItem('deckspofy_vol', String(clamped));
      if (clamped > 0 && isMuted) setIsMuted(false);
      if (audioRef.current) {
        audioRef.current.volume = clamped;
      }
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.volume = next ? 0 : volume;
      }
      return next;
    });
  }, [volume]);

  const toggleShuffle = useCallback(() => setShuffle((prev) => !prev), []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  // Audio events + Media Session API for lock screen & background playback
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      const cur = audio.currentTime || 0;
      const dur = Number.isFinite(audio.duration) ? audio.duration : 0;
      setCurrentTime(cur);
      if (dur > 0) setDuration(dur);

      // Record play count + listening history after 4 seconds of genuine playback
      if (
        currentTrack &&
        countedTrackRef.current !== currentTrack.id &&
        (cur >= 4 || (dur > 0 && dur < 5 && cur >= 1))
      ) {
        countedTrackRef.current = currentTrack.id;
        supabaseMain
          .rpc('increment_play_count', {
            p_song_id: currentTrack.id,
            p_duration: Math.round(dur || cur),
          })
          .then(() => {})
          .catch(() => {});
      }

      if ('mediaSession' in navigator && typeof navigator.mediaSession.setPositionState === 'function' && dur > 0) {
        try {
          navigator.mediaSession.setPositionState({
            duration: dur,
            playbackRate: audio.playbackRate || 1,
            position: Math.min(cur, dur),
          });
        } catch {
          // ignore browser state error
        }
      }
    };

    const handlePlay = () => {
      setIsPlaying(true);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    };

    const handlePause = () => {
      setIsPlaying(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    };

    const handleEnded = () => {
      playNext(true);
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('play', handlePlay);
    audio.addEventListener('pause', handlePause);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('play', handlePlay);
      audio.removeEventListener('pause', handlePause);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [currentTrack, playNext]);

  // Update Media Session Metadata & Lock Screen Handlers whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack || !('mediaSession' in navigator)) return;

    const fallbackLogo = new URL('./logo.png', window.location.href).href;
    const artSrc = currentTrack.cover_url || fallbackLogo;
    const artistName = currentTrack.artist?.name || currentTrack.artist_name || 'DeckSpofy';
    const albumName = currentTrack.album?.title || currentTrack.album_name || 'DeckSpofy';

    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: currentTrack.title,
        artist: artistName,
        album: albumName,
        artwork: [
          { src: artSrc, sizes: '96x96', type: 'image/png' },
          { src: artSrc, sizes: '256x256', type: 'image/png' },
          { src: artSrc, sizes: '512x512', type: 'image/png' },
        ],
      });

      navigator.mediaSession.setActionHandler('play', () => {
        audioRef.current?.play().catch(() => {});
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        audioRef.current?.pause();
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => playPrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => playNext());
      navigator.mediaSession.setActionHandler('seekbackward', (details) => {
        const skip = details.seekOffset || 10;
        if (audioRef.current) seekTo(audioRef.current.currentTime - skip);
      });
      navigator.mediaSession.setActionHandler('seekforward', (details) => {
        const skip = details.seekOffset || 10;
        if (audioRef.current) seekTo(audioRef.current.currentTime + skip);
      });
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekTo(details.seekTime);
      });
      navigator.mediaSession.setActionHandler('stop', () => {
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.currentTime = 0;
        }
      });
    } catch {
      // Safari/older browsers may throw on unsupported action names
    }
  }, [currentTrack, playNext, playPrev, seekTo]);

  return (
    <PlayerContext.Provider
      value={{
        queue,
        currentTrack,
        currentIndex,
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
        loadLyrics,
        playSong,
        togglePlay,
        playNext,
        playPrev,
        seekTo,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        playlistModalSong,
        setPlaylistModalSong,
      }}
    >
      <audio
        ref={audioRef}
        playsInline
        preload="auto"
        crossOrigin="anonymous"
        style={{ display: 'none' }}
      />
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within PlayerProvider');
  return ctx;
}
