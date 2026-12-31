import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useI18n } from '../context/I18nContext';
import { SongCard } from '../components/SongCard';
import { SkeletonCards } from '../components/SkeletonGrid';

export function ExplorePage() {
  const { t } = useI18n();
  const [genres, setGenres] = useState([]);
  const [activeGenre, setActiveGenre] = useState('ALL');
  const [songs, setSongs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabaseMain
      .from('genres')
      .select('*')
      .order('name', { ascending: true })
      .then(({ data }) => setGenres(data || []));
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      let query = supabaseMain
        .from('songs')
        .select('*, artist:artists(*), album:albums(*)')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .limit(40);

      if (activeGenre !== 'ALL') {
        query = query.eq('genre', activeGenre);
      }

      const { data } = await query;
      if (active) {
        setSongs(data || []);
        setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [activeGenre]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Compass size={26} color="var(--ds-sky-blue)" />
            {t('explore.title')}
          </h1>
          <p className="page-subtitle">{t('explore.subtitle')}</p>
        </div>
      </div>

      <div className="tab-bar">
        <button
          type="button"
          className={`tab-pill ${activeGenre === 'ALL' ? 'active' : ''}`}
          onClick={() => setActiveGenre('ALL')}
        >
          {t('explore.allGenres')}
        </button>
        {genres.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`tab-pill ${activeGenre === g.name ? 'active' : ''}`}
            onClick={() => setActiveGenre(g.name)}
          >
            {g.name}
          </button>
        ))}
      </div>

      {loading ? (
        <SkeletonCards count={8} />
      ) : songs.length === 0 ? (
        <div className="empty-state">
          <p>{t('home.noMusicYet')}</p>
        </div>
      ) : (
        <div className="card-grid">
          {songs.map((song) => (
            <SongCard key={song.id} song={song} queue={songs} />
          ))}
        </div>
      )}
    </div>
  );
}
