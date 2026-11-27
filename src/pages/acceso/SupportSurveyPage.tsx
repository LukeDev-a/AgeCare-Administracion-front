import { useEffect, useRef, useState, type FormEvent } from 'react';
import { answerSupportSurvey, inspectSupportSurvey, type SurveyInfo } from '../../api/supportSurvey';
import { ThemeToggle } from '../../components/ThemeToggle';

const SCORES = ['Muy insatisfecho', 'Insatisfecho', 'Neutral', 'Satisfecho', 'Muy satisfecho'];

export function SupportSurveyPage() {
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '');
  const [info, setInfo] = useState<SurveyInfo | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [retry, setRetry] = useState(0);
  const [score, setScore] = useState('');
  const guard = useRef(false);

  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname);
    if (!token) return;
    const controller = new AbortController();
    inspectSupportSurvey(token, controller.signal).then(value => {
      if (!controller.signal.aborted) { setInfo(value); setSent(value.answered); setError(''); }
    }).catch((exception: unknown) => {
      if (!controller.signal.aborted) setError(exception instanceof Error ? exception.message : 'No fue posible consultar la encuesta.');
    });
    return () => controller.abort();
  }, [token, retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (guard.current || !info || sent) return;
    const data = new FormData(event.currentTarget);
    const resolution = String(data.get('resolution'));
    if (!['yes', 'partially', 'no'].includes(resolution) || !score) return;
    guard.current = true; setBusy(true); setError('');
    try {
      await answerSupportSurvey({ token, score: Number(score), resolution: resolution as 'yes' | 'partially' | 'no', comment: String(data.get('comment') ?? '').trim() });
      setSent(true);
    } catch (exception) {
      setError(exception instanceof Error ? exception.message : 'No fue posible guardar tu respuesta. Intenta nuevamente.');
    } finally { guard.current = false; setBusy(false); }
  }

  return <main className="login-screen"><div className="login-card support-survey tw:space-y-6">
    <div className="login-theme"><ThemeToggle /></div>
    <div><p className="tw:mb-2 tw:text-sm tw:font-bold tw:text-brand-ink">AgeCare · Atención y soporte</p>
      <h1 className="tw:text-2xl tw:font-bold">{sent ? 'Gracias por tu opinión' : '¿Cómo fue tu atención?'}</h1>
      {info && !sent && <p className="tw:mt-2 tw:text-muted">Ticket #{info.number}</p>}</div>
    {sent ? <p role="status">Tu respuesta quedó registrada. Ya puedes cerrar esta página.</p> : !token ? <p role="alert">Abre el enlace de la encuesta que recibiste por correo.</p> : <>
      {error && <p className="audit-error" role="alert">{error}</p>}
      {!info && !error && <p role="status">Consultando encuesta…</p>}
      {!info && error && <button type="button" className="theme-toggle" onClick={() => { setError(''); setRetry(value => value + 1); }}>Reintentar</button>}
      {info && <form className="login-form" onSubmit={submit}>
        <fieldset disabled={busy} className="tw:min-w-0 tw:space-y-6 tw:border-0">
          <fieldset className="tw:min-w-0 tw:border-0"><legend className="tw:mb-3 tw:font-semibold">¿Qué tan satisfecho quedaste con la atención?</legend>
            <div className="tw:grid tw:gap-2">{SCORES.map((label, index) => <label key={label} className={`tw:flex tw:cursor-pointer tw:items-center tw:gap-3 tw:rounded-xl tw:border tw:border-solid tw:p-3 ${score === String(index + 1) ? 'tw:border-brand tw:bg-brand-soft' : 'tw:border-stroke'}`}>
              <input type="radio" name="score" value={index + 1} required checked={score === String(index + 1)} onChange={event => setScore(event.target.value)} className="tw:accent-brand" />
              <span className="tw:font-bold">{index + 1}</span><span>{label}</span></label>)}</div>
          </fieldset>
          <label className="login-field">¿Se resolvió tu solicitud?<select name="resolution" defaultValue="" required className="tw:min-h-11 tw:rounded-lg tw:border tw:border-solid tw:border-stroke tw:bg-panel tw:px-3 tw:text-ink">
            <option value="" disabled>Selecciona una opción</option><option value="yes">Sí</option><option value="partially">Parcialmente</option><option value="no">No</option></select></label>
          <label className="login-field">¿Qué podríamos mejorar?<textarea name="comment" maxLength={1000} rows={4} className="tw:w-full tw:rounded-lg tw:border tw:border-solid tw:border-stroke tw:bg-panel tw:p-3 tw:text-ink" /><span className="tw:text-xs tw:text-muted">Opcional · Hasta 1.000 caracteres. No incluyas contraseñas ni información médica o personal innecesaria.</span></label>
        </fieldset>
        <button className="login-submit" type="submit" disabled={busy}>{busy ? 'Enviando…' : 'Enviar opinión'}</button>
        <p className="tw:text-xs tw:text-muted">La participación es voluntaria. Se admite una respuesta por ticket; no podrá modificarse después de enviarla.</p>
      </form>}
    </>}
  </div></main>;
}
