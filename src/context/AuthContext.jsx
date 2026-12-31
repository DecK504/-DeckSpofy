import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabaseMain, fetchEnabledAuthProviders } from '../lib/supabaseClients';
import { useI18n } from './I18nContext';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const { setLanguage, t } = useI18n();
  const { showToast } = useToast();

  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [artistProfile, setArtistProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  const [favoritesSet, setFavoritesSet] = useState(new Set());
  const [followingSet, setFollowingSet] = useState(new Set());
  const [savedAlbumsSet, setSavedAlbumsSet] = useState(new Set());
  const [followedArtistsSet, setFollowedArtistsSet] = useState(new Set());
  const [notifications, setNotifications] = useState([]);
  const [authProviders, setAuthProviders] = useState({
    email: true,
    google: false,
    facebook: false,
    mailerAutoconfirm: false,
  });

  const loadUserCollections = useCallback(async (uid) => {
    if (!uid) {
      setFavoritesSet(new Set());
      setFollowingSet(new Set());
      setSavedAlbumsSet(new Set());
      setFollowedArtistsSet(new Set());
      setNotifications([]);
      setArtistProfile(null);
      return;
    }

    const [favRes, folRes, albRes, artFolRes, artRes, notifRes] = await Promise.all([
      supabaseMain.from('favorites').select('song_id').eq('user_id', uid),
      supabaseMain.from('followers').select('following_id').eq('follower_id', uid),
      supabaseMain.from('saved_albums').select('album_id').eq('user_id', uid),
      supabaseMain.from('followed_artists').select('artist_id').eq('user_id', uid),
      supabaseMain.from('artists').select('*').eq('user_id', uid).maybeSingle(),
      supabaseMain
        .from('notifications')
        .select('*')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

    setFavoritesSet(new Set((favRes.data || []).map((r) => r.song_id)));
    setFollowingSet(new Set((folRes.data || []).map((r) => r.following_id)));
    setSavedAlbumsSet(new Set((albRes.data || []).map((r) => r.album_id)));
    setFollowedArtistsSet(new Set((artFolRes.data || []).map((r) => r.artist_id)));
    setArtistProfile(artRes.data || null);
    setNotifications(notifRes.data || []);
  }, []);

  const loadProfile = useCallback(
    async (authUser) => {
      if (!authUser) {
        setProfile(null);
        await loadUserCollections(null);
        return null;
      }

      const { data, error } = await supabaseMain
        .from('profiles')
        .select('*')
        .eq('id', authUser.id)
        .maybeSingle();

      if (!error && data) {
        setProfile(data);
        if (data.language === 'es' || data.language === 'en') {
          setLanguage(data.language);
        }
        await loadUserCollections(authUser.id);
        return data;
      }

      setProfile(null);
      return null;
    },
    [loadUserCollections, setLanguage]
  );

  useEffect(() => {
    let mounted = true;

    const init = async () => {
      const [providers, sessionRes] = await Promise.all([
        fetchEnabledAuthProviders(),
        supabaseMain.auth.getSession(),
      ]);

      if (!mounted) return;
      setAuthProviders(providers);

      const currentSession = sessionRes.data?.session || null;
      setSession(currentSession);
      setUser(currentSession?.user || null);

      if (window.location.href.includes('type=recovery')) {
        setPasswordRecoveryMode(true);
      }

      if (currentSession?.user) {
        await loadProfile(currentSession.user);
      }
      if (mounted) setLoading(false);
    };

    init();

    const { data: listener } = supabaseMain.auth.onAuthStateChange(async (event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setUser(nextSession?.user || null);

      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }

      if (nextSession?.user) {
        await loadProfile(nextSession.user);
      } else {
        setProfile(null);
        await loadUserCollections(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile, loadUserCollections]);

  const refreshProfile = useCallback(async () => {
    if (user) {
      return await loadProfile(user);
    }
    return null;
  }, [user, loadProfile]);

  const signUp = async ({ name, email, password, language }) => {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { data, error } = await supabaseMain.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: {
          name: name.trim(),
          language: language || 'es',
        },
      },
    });
    if (error) throw error;
    return data;
  };

  const signIn = async ({ email, password }) => {
    const { data, error } = await supabaseMain.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    if (data?.user) {
      await loadProfile(data.user);
    }
    return data;
  };

  const signInWithOAuth = async (provider) => {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { data, error } = await supabaseMain.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    if (error) throw error;
    return data;
  };

  const resendVerificationEmail = async (email) => {
    const redirectTo = `${window.location.origin}${window.location.pathname}`;
    const { error } = await supabaseMain.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: redirectTo },
    });
    if (error) throw error;
  };

  const sendPasswordRecovery = async (email) => {
    const redirectTo = `${window.location.origin}${window.location.pathname}?type=recovery`;
    const { error } = await supabaseMain.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    const { error } = await supabaseMain.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setPasswordRecoveryMode(false);
  };

  const signOut = async () => {
    await supabaseMain.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setArtistProfile(null);
  };

  const deleteAccount = async () => {
    const { error } = await supabaseMain.rpc('delete_own_account');
    if (error) throw error;
    await signOut();
  };

  const toggleFavorite = async (songId) => {
    if (!user) {
      showToast(t('common.loginRequired'), 'error');
      return false;
    }
    const isFav = favoritesSet.has(songId);
    if (isFav) {
      const { error } = await supabaseMain
        .from('favorites')
        .delete()
        .eq('user_id', user.id)
        .eq('song_id', songId);
      if (error) {
        showToast(error.message, 'error');
        return isFav;
      }
      setFavoritesSet((prev) => {
        const next = new Set(prev);
        next.delete(songId);
        return next;
      });
      return false;
    } else {
      const { error } = await supabaseMain
        .from('favorites')
        .insert({ user_id: user.id, song_id: songId });
      if (error) {
        showToast(error.message, 'error');
        return isFav;
      }
      setFavoritesSet((prev) => new Set([...prev, songId]));
      return true;
    }
  };

  const toggleFollowUser = async (targetUserId) => {
    if (!user) {
      showToast(t('common.loginRequired'), 'error');
      return false;
    }
    if (targetUserId === user.id) return false;
    const isFol = followingSet.has(targetUserId);
    if (isFol) {
      const { error } = await supabaseMain
        .from('followers')
        .delete()
        .eq('follower_id', user.id)
        .eq('following_id', targetUserId);
      if (error) {
        showToast(error.message, 'error');
        return isFol;
      }
      setFollowingSet((prev) => {
        const next = new Set(prev);
        next.delete(targetUserId);
        return next;
      });
      return false;
    } else {
      const { error } = await supabaseMain
        .from('followers')
        .insert({ follower_id: user.id, following_id: targetUserId });
      if (error) {
        showToast(error.message, 'error');
        return isFol;
      }
      setFollowingSet((prev) => new Set([...prev, targetUserId]));
      return true;
    }
  };

  const toggleSaveAlbum = async (albumId) => {
    if (!user) {
      showToast(t('common.loginRequired'), 'error');
      return false;
    }
    const isSaved = savedAlbumsSet.has(albumId);
    if (isSaved) {
      const { error } = await supabaseMain
        .from('saved_albums')
        .delete()
        .eq('user_id', user.id)
        .eq('album_id', albumId);
      if (error) return isSaved;
      setSavedAlbumsSet((prev) => {
        const next = new Set(prev);
        next.delete(albumId);
        return next;
      });
      return false;
    } else {
      const { error } = await supabaseMain
        .from('saved_albums')
        .insert({ user_id: user.id, album_id: albumId });
      if (error) return isSaved;
      setSavedAlbumsSet((prev) => new Set([...prev, albumId]));
      return true;
    }
  };

  const toggleFollowArtist = async (artistId) => {
    if (!user) {
      showToast(t('common.loginRequired'), 'error');
      return false;
    }
    const isFol = followedArtistsSet.has(artistId);
    if (isFol) {
      const { error } = await supabaseMain
        .from('followed_artists')
        .delete()
        .eq('user_id', user.id)
        .eq('artist_id', artistId);
      if (error) return isFol;
      setFollowedArtistsSet((prev) => {
        const next = new Set(prev);
        next.delete(artistId);
        return next;
      });
      return false;
    } else {
      const { error } = await supabaseMain
        .from('followed_artists')
        .insert({ user_id: user.id, artist_id: artistId });
      if (error) return isFol;
      setFollowedArtistsSet((prev) => new Set([...prev, artistId]));
      return true;
    }
  };

  const markNotificationsRead = async () => {
    if (!user) return;
    await supabaseMain
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        artistProfile,
        setArtistProfile,
        loading,
        isAdmin: profile?.role === 'admin' && !profile?.is_blocked,
        isBlocked: Boolean(profile?.is_blocked),
        passwordRecoveryMode,
        setPasswordRecoveryMode,
        authProviders,
        favoritesSet,
        followingSet,
        savedAlbumsSet,
        followedArtistsSet,
        notifications,
        unreadCount,
        refreshProfile,
        signUp,
        signIn,
        signInWithOAuth,
        resendVerificationEmail,
        sendPasswordRecovery,
        updatePassword,
        signOut,
        deleteAccount,
        toggleFavorite,
        toggleFollowUser,
        toggleSaveAlbum,
        toggleFollowArtist,
        markNotificationsRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
