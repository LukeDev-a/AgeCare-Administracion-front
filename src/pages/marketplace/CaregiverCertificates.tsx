import { useEffect, useState } from 'react';
import { fetchCaregiverCertificates, downloadCaregiverCertificate, reviewCaregiverCertificate,
  type Caregiver, type CaregiverCertificate } from '../../api/caregivers';
import { marketStyles as s } from './marketStyles';

export function CaregiverCertificates({caregiver, onUpdated, onBusyChange = () => {}}: {caregiver:Caregiver; onUpdated:(value:Caregiver)=>void; onBusyChange?:(value:boolean)=>void}) {
  const [files,setFiles]=useState<CaregiverCertificate[]|null>(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [selected,setSelected]=useState<CaregiverCertificate|null>(null);
  const [note,setNote]=useState('');
  const [confirmed,setConfirmed]=useState(false);
  useEffect(()=>{let active=true; fetchCaregiverCertificates(caregiver.caregiver_id)
    .then(value=>{if(active)setFiles(value);}).catch(err=>{if(active)setError(err.message);});return()=>{active=false;};},[caregiver.caregiver_id]);
  async function review() {
    if(!selected||!confirmed||note.trim().length<5||busy)return;
    setBusy(true);onBusyChange(true);setError('');
    try {
      const value=await reviewCaregiverCertificate(caregiver.caregiver_id,selected,!selected.verified,note.trim());
      setFiles(await fetchCaregiverCertificates(caregiver.caregiver_id));
      setSelected(null);setNote('');setConfirmed(false);onUpdated(value);
    } catch(err){setError(err instanceof Error?err.message:'No fue posible registrar la revisión.');
      try{const fresh=await fetchCaregiverCertificates(caregiver.caregiver_id);setFiles(fresh);
        setSelected(fresh.find(file=>file.id===selected.id)??null);setConfirmed(false);
      }catch{/* conservar el error y la edición */}}
    finally{setBusy(false);onBusyChange(false);}
  }
  async function download(file:CaregiverCertificate){setBusy(true);onBusyChange(true);setError('');
    try{await downloadCaregiverCertificate(caregiver.caregiver_id,file);}catch(err){setError(err instanceof Error?err.message:'No fue posible descargar.');}
    finally{setBusy(false);onBusyChange(false);}}
  return <section className={s.section} aria-label="Certificados adjuntos"><h3 className="tw:font-bold">Certificados adjuntos</h3>
    <p className={s.muted}>Descarga y revisa cada documento antes de registrar su verificación. La revisión manual no consulta a la entidad emisora.</p>
    {error&&<p role="alert" className={s.error}>{error}</p>}
    {!files?<p role="status">Cargando certificados…</p>:files.length===0?<p className={s.muted}>Este perfil no tiene archivos adjuntos. Conserva la verificación registrada anteriormente.</p>:
      <ul className="tw:space-y-4">{files.map(file=><li key={file.id} className="tw:rounded-xl tw:border tw:border-line tw:p-4">
        <p className="tw:break-words tw:font-semibold">{file.filename}</p>
        <p className={s.muted}>{Math.ceil(file.size_bytes/1024)} KB · {file.verified?'Verificado':'Pendiente de verificación'}</p>
        {file.verified_at&&<p className={s.muted}>Revisado por {file.verified_by_name} · {new Date(file.verified_at).toLocaleString('es-CL')}</p>}
        {file.review_note&&<p>{file.review_note}</p>}
        <div className={s.actions}><button className={s.button} disabled={busy} onClick={()=>void download(file)}>Descargar documento</button>
          <button className={s.button} disabled={busy||caregiver.status==='approved'} onClick={()=>{setSelected(file);setNote('');setConfirmed(false);}}>{file.verified?'Marcar pendiente':'Verificar documento'}</button></div>
      </li>)}</ul>}
    {selected&&<div className="tw:mt-4 tw:space-y-4"><strong>{selected.verified?'Dejar pendiente':'Verificar'}: {selected.filename}</strong>
      <label className={s.label}>Resultado de la revisión<textarea className={s.field} value={note} maxLength={500} disabled={busy} onChange={e=>setNote(e.target.value)} placeholder="Indica lo que comprobaste en el documento."/><span className={s.muted}>De 5 a 500 caracteres. Queda registrado con tu nombre y fecha.</span></label>
      <label><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>setConfirmed(e.target.checked)}/> He revisado el documento y confirmo esta decisión.</label>
      <div className={s.actions}><button className={s.button} disabled={busy} onClick={()=>setSelected(null)}>Cancelar</button><button className={`${s.button} ${s.primary}`} disabled={busy||!confirmed||note.trim().length<5} onClick={()=>void review()}>{busy?'Guardando…':'Confirmar revisión'}</button></div>
    </div>}
  </section>;
}
