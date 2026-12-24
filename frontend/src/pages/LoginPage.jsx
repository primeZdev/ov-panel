import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BrandMark } from '../components/ui/Brand';
import {
  EyeIcon,
  EyeOffIcon,
  AlertIcon,
  LockIcon,
  ShieldIcon,
  GlobeLockIcon,
  ActivityIcon,
} from '../components/ui/Icons';

const LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(username, password);
      navigate('/');
    } catch {
      setError(t('loginError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div id="login-container">
      <section className="login-brand" aria-hidden="true">
        <BrandMark size={52} />
        <div className="login-brand-copy">
          <div className="login-brand-kicker">{t('loginKicker')}</div>
          <h1 className="login-brand-title">
            {t('loginHeadlineLine1')} <em>{t('loginHeadlineAccent')}</em>
          </h1>
          <p className="login-brand-desc">{t('loginHeadlineDesc')}</p>
        </div>
        <div className="login-brand-foot">
          <ShieldIcon size={15} />
          <span>{t('loginFooter')}</span>
        </div>
      </section>

      <section className="login-panel">
        <div className="login-box">
          <div className="login-mobile-mark">
            <BrandMark size={38} />
            <span className="brand-text">
              <span className="brand-word">OV Panel</span>
              <span className="brand-sub">{t('brandTagline')}</span>
            </span>
          </div>

          <div className="login-heading">
            <h1>{t('loginTitle')}</h1>
            <p>{t('loginSubtitle')}</p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="username">{t('username')}</label>
              <input
                className="input"
                type="text"
                id="username"
                name="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                autoFocus
                required
              />
            </div>

            <div className="field">
              <label htmlFor="password">{t('password')}</label>
              <div className="login-password-wrap">
                <input
                  className="input"
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />
                <button
                  type="button"
                  className="login-password-toggle"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                  title={showPassword ? t('hidePassword') : t('showPassword')}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
                </button>
              </div>
            </div>

            {error && (
              <div className="error-message" role="alert">
                <AlertIcon size={16} />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <LockIcon size={16} />}
              <span>{t('loginButton')}</span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
};

export default LoginPage;
