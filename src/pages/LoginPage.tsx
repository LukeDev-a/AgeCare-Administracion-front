import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { ThemeToggle } from '../components/ThemeToggle';
import { LoginError, lockoutRemaining, lockoutTime } from '../lib/loginLockout';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [lock, setLock] = useState<{ email: string; until: number } | null>(null);
  const [now, setNow] = useState(0);
  const submitting = useRef(false);
  const remaining = lock?.email === email.trim().toLowerCase() ? lockoutRemaining(lock.until, now) : 0;
  useEffect(() => {
    if (!lock) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [lock]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || remaining > 0) return;
    submitting.current = true;
    const form = new FormData(event.currentTarget);
    const otpCode = String(form.get('otp_code') ?? '').trim();
    const recoveryCode = String(form.get('recovery_code') ?? '').trim();
    setError('');
    setIsSubmitting(true);
    try {
      await login({
        email: String(form.get('email') ?? '').trim(),
        password: String(form.get('password') ?? ''),
        ...(otpCode ? { otp_code: otpCode } : {}),
        ...(recoveryCode ? { recovery_code: recoveryCode } : {}),
      });
      navigate('/comercial', { replace: true });
    } catch (err) {
      if (err instanceof LoginError && err.retryAfterSeconds) {
        const receivedAt = Date.now();
        setNow(receivedAt);
        setLock({ email: String(form.get('email') ?? '').trim().toLowerCase(), until: receivedAt + err.retryAfterSeconds * 1000 });
      }
      if (err instanceof Error && err.message === 'MFA_ENROLLMENT_REQUIRED') { navigate('/configurar-mfa'); return; }
      setError(err instanceof Error ? err.message : 'No fue posible iniciar sesión.');
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }

  const passwordAction = showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña';

  return (
    <section className="login-screen admin-login" aria-label="Acceso a la consola de AgeCare">
      <header className="admin-login-topbar">
        <div className="admin-login-wordmark"><span className="logo-mark" aria-hidden="true">A</span><span>AgeCare<span className="admin-login-product">Consola de administración</span></span></div>
        <ThemeToggle />
      </header>
      <div className="admin-login-layout">
      <aside className="admin-login-intro">
        <span className="admin-login-eyebrow">CONECTAMOS EL CUIDADO</span>
        <h1>Una mirada clara.<br />Una mejor gestión.</h1>
        <p>La información y las herramientas de AgeCare, reunidas en un solo lugar.</p>
        <div className="admin-login-overview" aria-hidden="true">
          <div className="admin-login-preview-title"><span className="admin-login-preview-icon">A</span><span>Todo conectado</span><span className="admin-login-preview-dot" /></div>
          <div className="admin-login-preview-bars"><span /><span /><span /><span /><span /><span /><span /><span /></div>
          <div className="admin-login-preview-caption"><span>Analítica</span><span>Operación</span><span>Seguimiento</span></div>
        </div>
        <div className="admin-login-intro-note"><span aria-hidden="true">↗</span><p>Consulta indicadores, gestiona contenido y acompaña la operación de la plataforma.</p></div>
      </aside>
      <div className="login-card">
        <div className="admin-login-heading">
          <span className="admin-login-eyebrow">ACCESO DEL EQUIPO</span>
          <h2>Inicia sesión</h2>
          <p>Ingresa con tu cuenta de la consola.</p>
        </div>
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="login-field">
            <label htmlFor="login-email">Correo electrónico</label>
            <input id="login-email" name="email" type="email" autoComplete="username" placeholder="nombre@empresa.com" required value={email} onChange={event => { setEmail(event.target.value); setError(''); }} />
          </div>
          <div className="login-field">
            <label htmlFor="login-password">Contraseña</label>
            <div className="admin-login-password">
              <input id="login-password" name="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" required
                autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Ingresa tu contraseña" />
              <button type="button" aria-label={`${passwordAction} (Contraseña)`} title={passwordAction} aria-pressed={showPassword}
                aria-controls="login-password" onClick={() => setShowPassword(current => !current)}
                className="admin-login-eye">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {showPassword && <path d="m3 3 18 18" />}
                </svg>
              </button>
            </div>
          </div>
          <div className="login-field">
            <label htmlFor="login-otp">Código MFA</label>
            <input id="login-otp" name="otp_code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} autoComplete="one-time-code" placeholder="6 dígitos" aria-describedby="login-otp-help" />
            <p id="login-otp-help" className="admin-login-field-help">Si tu cuenta tiene MFA, escribe el código de tu autenticador.</p>
          </div>
          <div className="login-error" role="alert" aria-live="polite">{remaining > 0 ? 'Cuenta bloqueada temporalmente por intentos fallidos.' : lock?.email === email.trim().toLowerCase() && lock.until <= now ? 'El tiempo de bloqueo terminó. Puedes volver a intentar iniciar sesión.' : error}</div>
          {remaining > 0 && <p className="login-help">Podrás volver a intentar en <strong role="timer" aria-live="off">{lockoutTime(remaining)}</strong>. No necesitas enviar más intentos mientras esperas.</p>}
          <details className="admin-login-recovery"><summary>Usar un código de recuperación</summary><div className="login-field"><label htmlFor="login-recovery">Código de recuperación</label><input id="login-recovery" name="recovery_code" autoComplete="off" maxLength={40} aria-describedby="login-recovery-help" /><p id="login-recovery-help" className="admin-login-field-help">Usa el código MFA o un código de recuperación, no ambos.</p></div></details>
          <button className={`login-submit${isSubmitting ? ' is-loading' : ''}`} type="submit" disabled={isSubmitting || remaining > 0}>
            {isSubmitting && <span className="login-spinner" aria-hidden="true" />}
            <span className="login-submit-label">{isSubmitting ? 'Verificando...' : 'Iniciar sesión'}</span>
          </button>
          <nav className="admin-login-links" aria-label="Recuperar acceso">
            <Link to="/recuperar-contrasena">¿Olvidaste tu contraseña?</Link>
            <Link to="/recuperar-mfa">Perdí mi autenticador y mis códigos</Link>
          </nav>
        </form>
        <p className="admin-login-footer"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg> Solo para personal autorizado</p>
      </div>
      </div>
    </section>
  );
}
