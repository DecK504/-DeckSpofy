import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Mail, Lock, User, ArrowRight, Globe, RefreshCw, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/I18nContext';
import { useToast } from '../context/ToastContext';
import { BrandLogo } from '../components/BrandLogo';

function AuthLanguageCorner() {
  const { lang, setLanguage } = useI18n();
  return (
    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={() => setLanguage(lang === 'es' ? 'en' : 'es')}
      >
        <Globe size={15} />
        {lang === 'es' ? 'ES / EN' : 'EN / ES'}
      </button>
    </div>
  );
}

export function LoginPage() {
  const { user, isBlocked, authProviders, signIn, signInWithOAuth } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user && !isBlocked) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await signIn({ email, password });
      showToast(t('auth.welcomeBack'), 'success');
      navigate('/');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <AuthLanguageCorner />
        <div className="auth-logo-hero">
          <BrandLogo size="lg" vertical={true} showText={true} subtitle={t('brand.tagline')} />
          <h1 style={{ fontSize: '1.45rem', marginTop: 8 }}>{t('auth.welcomeBack')}</h1>
          <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>{t('auth.loginSubtitle')}</p>
        </div>

        {isBlocked && (
          <div className="glass-subtle" style={{ padding: 14, borderColor: 'var(--ds-danger)', display: 'flex', gap: 10 }}>
            <ShieldAlert size={20} color="var(--ds-danger)" style={{ flexShrink: 0 }} />
            <div>
              <strong style={{ color: '#FCA5A5' }}>{t('auth.blockedTitle')}</strong>
              <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: 'var(--ds-text-secondary)' }}>
                {t('auth.blockedDesc')}
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">{t('auth.emailLabel')}</label>
            <div style={{ position: 'relative' }}>
              <Mail size={16} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--ds-text-muted)' }} />
              <input
                type="email"
                required
                className="form-input"
                style={{ paddingLeft: 38 }}
                placeholder={t('auth.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="form-label">{t('auth.passwordLabel')}</label>
              <Link to="/forgot-password" className="section-link" style={{ fontSize: '0.78rem' }}>
                {t('auth.forgotLink')}
              </Link>
            </div>
            <div style={{ position: 'relative' }}>
              <Lock size={16} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--ds-text-muted)' }} />
              <input
                type="password"
                required
                minLength={6}
                className="form-input"
                style={{ paddingLeft: 38 }}
                placeholder={t('auth.passwordPlaceholder')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', marginTop: 4 }}>
            {submitting ? t('common.loading') : t('auth.loginBtn')}
            <ArrowRight size={17} />
          </button>
        </form>

        {(authProviders.google || authProviders.facebook) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--ds-text-muted)' }}>
              {t('auth.orContinueWith')}
            </div>
            {authProviders.google && (
              <button type="button" className="btn btn-secondary" onClick={() => signInWithOAuth('google')}>
                {t('auth.continueGoogle')}
              </button>
            )}
            {authProviders.facebook && (
              <button type="button" className="btn btn-secondary" onClick={() => signInWithOAuth('facebook')}>
                {t('auth.continueFacebook')}
              </button>
            )}
          </div>
        )}

        <p style={{ textAlign: 'center', fontSize: '0.88rem', color: 'var(--ds-text-secondary)', margin: 0 }}>
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="section-link">
            {t('auth.goRegister')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function RegisterPage() {
  const { user, authProviders, signUp, resendVerificationEmail, signInWithOAuth } = useAuth();
  const { t, lang } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');

  if (user) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const result = await signUp({ name, email, password, language: lang });
      if (result.session) {
        showToast(t('auth.welcomeBack'), 'success');
        navigate('/');
      } else {
        setPendingVerifyEmail(email);
        showToast(t('auth.verifyTitle'), 'info');
      }
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    try {
      await resendVerificationEmail(pendingVerifyEmail);
      showToast(t('auth.resendSuccess'), 'success');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <AuthLanguageCorner />
        <div className="auth-logo-hero">
          <BrandLogo size="lg" vertical={true} showText={true} subtitle={t('brand.tagline')} />
          <h1 style={{ fontSize: '1.42rem', marginTop: 8 }}>
            {pendingVerifyEmail ? t('auth.verifyTitle') : t('auth.createAccount')}
          </h1>
          <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>
            {pendingVerifyEmail ? t('auth.verifyDesc') : t('auth.registerSubtitle')}
          </p>
        </div>

        {pendingVerifyEmail ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div className="glass-subtle" style={{ padding: 14, textAlign: 'center' }}>
              <strong>{pendingVerifyEmail}</strong>
            </div>
            <button type="button" className="btn btn-secondary" onClick={handleResend}>
              <RefreshCw size={16} />
              {t('auth.resendEmail')}
            </button>
            <Link to="/login" className="btn btn-primary" style={{ textAlign: 'center' }}>
              {t('auth.backToLogin')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">{t('auth.nameLabel')}</label>
              <div style={{ position: 'relative' }}>
                <User size={16} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--ds-text-muted)' }} />
                <input
                  type="text"
                  required
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder={t('auth.namePlaceholder')}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <span className="form-hint">{t('auth.usernamePreview')}</span>
            </div>

            <div className="form-group">
              <label className="form-label">{t('auth.emailLabel')}</label>
              <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--ds-text-muted)' }} />
                <input
                  type="email"
                  required
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder={t('auth.emailPlaceholder')}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">{t('auth.passwordLabel')}</label>
              <div style={{ position: 'relative' }}>
                <Lock size={16} style={{ position: 'absolute', left: 13, top: 14, color: 'var(--ds-text-muted)' }} />
                <input
                  type="password"
                  required
                  minLength={6}
                  className="form-input"
                  style={{ paddingLeft: 38 }}
                  placeholder={t('auth.passwordPlaceholder')}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%' }}>
              {submitting ? t('common.loading') : t('auth.registerBtn')}
              <ArrowRight size={17} />
            </button>
          </form>
        )}

        {!pendingVerifyEmail && (authProviders.google || authProviders.facebook) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ textAlign: 'center', fontSize: '0.78rem', color: 'var(--ds-text-muted)' }}>
              {t('auth.orContinueWith')}
            </div>
            {authProviders.google && (
              <button type="button" className="btn btn-secondary" onClick={() => signInWithOAuth('google')}>
                {t('auth.continueGoogle')}
              </button>
            )}
            {authProviders.facebook && (
              <button type="button" className="btn btn-secondary" onClick={() => signInWithOAuth('facebook')}>
                {t('auth.continueFacebook')}
              </button>
            )}
          </div>
        )}

        <p style={{ textAlign: 'center', fontSize: '0.88rem', color: 'var(--ds-text-secondary)', margin: 0 }}>
          {t('auth.haveAccount')}{' '}
          <Link to="/login" className="section-link">
            {t('auth.goLogin')}
          </Link>
        </p>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { sendPasswordRecovery } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await sendPasswordRecovery(email);
      setSent(true);
      showToast(t('auth.recoverSubtitle'), 'success');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <AuthLanguageCorner />
        <div className="auth-logo-hero">
          <BrandLogo size="lg" vertical={true} showText={true} />
          <h1 style={{ fontSize: '1.38rem', marginTop: 6 }}>{t('auth.recoverTitle')}</h1>
          <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>{t('auth.recoverSubtitle')}</p>
        </div>

        {sent ? (
          <div className="glass-subtle" style={{ padding: 16, textAlign: 'center' }}>
            <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ds-sky-blue)' }}>{email}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="form-group">
              <label className="form-label">{t('auth.emailLabel')}</label>
              <input
                type="email"
                required
                className="form-input"
                placeholder={t('auth.emailPlaceholder')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? t('common.loading') : t('auth.sendRecoveryBtn')}
            </button>
          </form>
        )}

        <Link to="/login" className="section-link" style={{ textAlign: 'center' }}>
          {t('auth.backToLogin')}
        </Link>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const { t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      showToast('Passwords do not match', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      showToast(t('common.successSaved'), 'success');
      navigate('/');
    } catch (err) {
      showToast(err.message || t('common.errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-logo-hero">
          <BrandLogo size="lg" vertical={true} showText={true} />
          <h1 style={{ fontSize: '1.38rem', marginTop: 6 }}>{t('auth.resetTitle')}</h1>
          <p className="page-subtitle" style={{ fontSize: '0.88rem' }}>{t('auth.resetSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="form-group">
            <label className="form-label">{t('auth.passwordLabel')}</label>
            <input
              type="password"
              required
              minLength={6}
              className="form-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label">{t('auth.confirmPasswordLabel')}</label>
            <input
              type="password"
              required
              minLength={6}
              className="form-input"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? t('common.loading') : t('auth.updatePasswordBtn')}
          </button>
        </form>
      </div>
    </div>
  );
}
