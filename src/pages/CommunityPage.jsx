import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, Search, UserPlus, UserCheck, BadgeCheck } from 'lucide-react';
import { supabaseMain } from '../lib/supabaseClients';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { SkeletonCards } from '../components/SkeletonGrid';
import logoSrc from '../assets/logo.png';

export function CommunityPage() {
  const { user, followingSet, toggleFollowUser } = useAuth();
  const { t } = useI18n();

  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      let query = supabaseMain
        .from('public_profiles')
        .select('*')
        .or(`privacy_public_profile.eq.true${user ? `,id.eq.${user.id}` : ''}`)
        .order('is_official', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(48);

      if (search.trim()) {
        const pattern = `%${search.trim()}%`;
        query = query.or(`name.ilike.${pattern},username.ilike.${pattern}`);
      }

      const { data } = await query;
      if (active) {
        setUsers(data || []);
        setLoading(false);
      }
    }, 220);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [search, user]);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Users size={26} color="var(--ds-sky-blue)" />
            {t('community.title')}
          </h1>
          <p className="page-subtitle">{t('community.subtitle')}</p>
        </div>
      </div>

      <div style={{ position: 'relative', maxWidth: 440, marginBottom: 22 }}>
        <Search size={17} style={{ position: 'absolute', left: 15, top: 13, color: 'var(--ds-text-muted)' }} />
        <input
          type="search"
          className="form-input"
          style={{ paddingLeft: 42, borderRadius: 999 }}
          placeholder={t('community.searchUsersPlaceholder')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {loading ? (
        <SkeletonCards count={6} />
      ) : users.length === 0 ? (
        <div className="empty-state">
          <p>{t('community.noUsers')}</p>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
            gap: 16,
          }}
        >
          {users.map((u) => {
            const isMe = user?.id === u.id;
            const isFollowing = followingSet.has(u.id);

            return (
              <div
                key={u.id}
                className="media-card"
                style={{ padding: 18, alignItems: 'center', textAlign: 'center', gap: 10 }}
              >
                <Link to={`/profile/${u.username}`} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
                  <img
                    src={u.avatar_url || logoSrc}
                    alt={u.name}
                    style={{
                      width: 82,
                      height: 82,
                      borderRadius: '50%',
                      objectFit: 'cover',
                      border: u.is_official ? '2px solid var(--ds-sky-blue)' : '1px solid var(--ds-border-strong)',
                    }}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>
                    <span className="media-title">{u.name}</span>
                    {u.is_official && (
                      <span className="badge badge-official" style={{ fontSize: '0.68rem', padding: '2px 7px' }}>
                        <BadgeCheck size={12} /> {t('brand.officialBadge')}
                      </span>
                    )}
                  </div>
                  <span className="media-meta">@{u.username}</span>
                </Link>

                {u.bio && (
                  <p
                    style={{
                      margin: 0,
                      fontSize: '0.8rem',
                      color: 'var(--ds-text-secondary)',
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {u.bio}
                  </p>
                )}

                <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 6 }}>
                  <Link to={`/profile/${u.username}`} className="btn btn-secondary btn-sm">
                    {t('nav.profile')}
                  </Link>
                  {!isMe && (
                    <button
                      type="button"
                      className={`btn btn-sm ${isFollowing ? 'btn-ghost' : 'btn-primary'}`}
                      onClick={() => toggleFollowUser(u.id)}
                    >
                      {isFollowing ? (
                        <>
                          <UserCheck size={14} /> {t('community.following')}
                        </>
                      ) : (
                        <>
                          <UserPlus size={14} /> {t('community.follow')}
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
