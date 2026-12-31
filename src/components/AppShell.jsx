import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Home,
  Compass,
  Search,
  Library,
  ListMusic,
  Heart,
  Mic2,
  Users,
  User,
  Settings,
  ShieldCheck,
  LogOut,
  LogIn,
  Bell,
  Menu,
  X,
  Globe,
  Download,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { supabaseMain } from '../lib/supabaseClients';
import { BrandLogo } from './BrandLogo';
import { PersistentPlayer } from './PersistentPlayer';
import { AddToPlaylistModal } from './AddToPlaylistModal';
import logoSrc from '../assets/logo.png';

export function AppShell({ children }) {
  const {
    user,
    profile,
    isAdmin,
    signOut,
    notifications,
    unreadCount,
    markNotificationsRead,
  } = useAuth();
  const { t, lang, setLanguage } = useI18n();
  const navigate = useNavigate();

  const [quickQuery, setQuickQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);

  useEffect(() => {
    const handler = (e) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };

  const handleToggleLang = async () => {
    const next = lang === 'es' ? 'en' : 'es';
    setLanguage(next);
    if (user) {
      await supabaseMain.from('profiles').update({ language: next }).eq('id', user.id);
    }
  };

  const handleQuickSearch = (e) => {
    e.preventDefault();
    navigate(`/search?q=${encodeURIComponent(quickQuery.trim())}`);
  };

  const handleLogout = async () => {
    await signOut();
    setDrawerOpen(false);
    navigate('/login');
  };

  const navItems = [
    { to: '/', label: t('nav.home'), icon: Home },
    { to: '/explore', label: t('nav.explore'), icon: Compass },
    { to: '/search', label: t('nav.search'), icon: Search },
    { to: '/library', label: t('nav.library'), icon: Library },
    { to: '/playlists', label: t('nav.playlists'), icon: ListMusic },
    { to: '/favorites', label: t('nav.favorites'), icon: Heart },
    { to: '/artists', label: t('nav.artists'), icon: Mic2 },
    { to: '/community', label: t('nav.community'), icon: Users },
    { to: '/profile', label: t('nav.profile'), icon: User },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const renderNavLinks = (onNavigate) => (
    <>
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            onClick={onNavigate}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <Icon size={18} />
            <span>{item.label}</span>
          </NavLink>
        );
      })}

      {isAdmin && (
        <NavLink
          to="/admin"
          onClick={onNavigate}
          className={({ isActive }) => `nav-item admin-link ${isActive ? 'active' : ''}`}
        >
          <ShieldCheck size={18} />
          <span>{t('nav.admin')}</span>
        </NavLink>
      )}
    </>
  );

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="app-sidebar">
        <div className="sidebar-brand">
          <NavLink to="/" style={{ display: 'inline-flex', alignItems: 'center' }}>
            <BrandLogo size="md" showText={true} />
          </NavLink>
        </div>

        <nav className="sidebar-nav" aria-label="Primary navigation">
          {renderNavLinks(undefined)}
        </nav>

        <div className="sidebar-footer">
          {user ? (
            <button type="button" onClick={handleLogout} className="nav-item">
              <LogOut size={18} />
              <span>{t('nav.logout')}</span>
            </button>
          ) : (
            <NavLink to="/login" className="nav-item">
              <LogIn size={18} />
              <span>{t('nav.login')}</span>
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Content + Topbar */}
      <div className="app-main-wrap">
        <header className="app-topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              className="btn-icon mobile-menu-btn"
              onClick={() => setDrawerOpen(true)}
              aria-label={t('nav.menu')}
            >
              <Menu size={20} />
            </button>
            <NavLink to="/" className="topbar-mobile-brand">
              <BrandLogo size="xs" showText={true} />
            </NavLink>
          </div>

          <form className="topbar-search" onSubmit={handleQuickSearch}>
            <Search size={16} className="topbar-search-icon" />
            <input
              type="search"
              placeholder={t('home.quickSearchPlaceholder')}
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
            />
          </form>

          <div className="topbar-actions">
            {installPrompt && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleInstallPwa}>
                <Download size={15} />
                <span className="hide-xs">{t('nav.installApp')}</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={handleToggleLang}
              title={t('settings.languageLabel')}
            >
              <Globe size={16} />
              <span>{lang.toUpperCase()}</span>
            </button>

            {user && (
              <div style={{ position: 'relative' }}>
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => {
                    setNotifOpen((o) => !o);
                    if (!notifOpen && unreadCount > 0) {
                      markNotificationsRead();
                    }
                  }}
                  aria-label={t('nav.notifications')}
                >
                  <Bell size={18} />
                  {unreadCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 4,
                        right: 4,
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        background: 'var(--ds-sky-blue)',
                        color: '#07111D',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    className="glass-panel"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 46,
                      width: 320,
                      maxWidth: '88vw',
                      maxHeight: 380,
                      overflowY: 'auto',
                      padding: 14,
                      zIndex: 80,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
                      <strong style={{ fontSize: '0.9rem' }}>{t('nav.notifications')}</strong>
                      <button type="button" className="btn-icon" style={{ width: 24, height: 24 }} onClick={() => setNotifOpen(false)}>
                        <X size={14} />
                      </button>
                    </div>
                    {notifications.length === 0 ? (
                      <p style={{ color: 'var(--ds-text-muted)', fontSize: '0.84rem', margin: 0 }}>
                        {t('common.noNotifications')}
                      </p>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        {notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              setNotifOpen(false);
                              if (n.link) navigate(n.link);
                            }}
                            className="glass-subtle"
                            style={{ padding: 10, textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 3 }}
                          >
                            <span style={{ fontWeight: 600, fontSize: '0.85rem' }}>{n.title}</span>
                            <span style={{ fontSize: '0.78rem', color: 'var(--ds-text-secondary)' }}>{n.body}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {user && profile ? (
              <NavLink
                to="/profile"
                style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '4px 10px 4px 4px', borderRadius: 999, background: 'rgba(15, 34, 54, 0.7)', border: '1px solid var(--ds-border)' }}
              >
                <img
                  src={profile.avatar_url || logoSrc}
                  alt={profile.name}
                  style={{ width: 30, height: 30, borderRadius: '50%', objectFit: 'cover' }}
                />
                <span style={{ fontSize: '0.84rem', fontWeight: 600, maxWidth: 110, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {profile.name}
                </span>
              </NavLink>
            ) : (
              <NavLink to="/login" className="btn btn-primary btn-sm">
                {t('nav.login')}
              </NavLink>
            )}
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>

      {/* Mobile Slide-Out Drawer */}
      {drawerOpen && (
        <div className="mobile-drawer-backdrop" onClick={() => setDrawerOpen(false)}>
          <div className="mobile-drawer" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <BrandLogo size="sm" showText={true} />
              <button type="button" className="btn-icon" onClick={() => setDrawerOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <nav className="sidebar-nav">{renderNavLinks(() => setDrawerOpen(false))}</nav>
            <div className="sidebar-footer">
              {user ? (
                <button type="button" onClick={handleLogout} className="nav-item">
                  <LogOut size={18} />
                  <span>{t('nav.logout')}</span>
                </button>
              ) : (
                <NavLink to="/login" onClick={() => setDrawerOpen(false)} className="nav-item">
                  <LogIn size={18} />
                  <span>{t('nav.login')}</span>
                </NavLink>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar: Inicio, Buscar, Biblioteca, Perfil */}
      <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}>
          <Home size={20} />
          <span>{t('nav.home')}</span>
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}>
          <Search size={20} />
          <span>{t('nav.search')}</span>
        </NavLink>
        <NavLink to="/library" className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}>
          <Library size={20} />
          <span>{t('nav.library')}</span>
        </NavLink>
        <NavLink to="/profile" className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}>
          <User size={20} />
          <span>{t('nav.profile')}</span>
        </NavLink>
      </nav>

      {/* Persistent Audio Player + Add-to-Playlist Modal */}
      <PersistentPlayer />
      <AddToPlaylistModal />
    </div>
  );
}
