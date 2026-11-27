import { useCallback, useState } from 'react';
import { useAnalyticsRemote as useRemote } from '../../hooks/useAnalyticsRemote';
import type { ActivityRequestInit } from '../../lib/requestActivity';
import { fetchCriticalProcesses, fetchOpsLatency, fetchOpsStatus, type OpsWindow } from '../../api/operational';
import { percent } from '../../lib/format';
import { getOpsStatus } from '../../lib/statusMeta';
import { OPS_COMPONENTS, opsDate, opsExecution, opsMeasurement, opsOrigin } from '../../lib/operationalMeta';
import { LatencyChart } from './LatencyChart';
import { OpsComponentCard } from './OpsComponentCard';
import { IncidentsPanel } from './IncidentsPanel';
import { LoadingIndicator } from './LoadingIndicator';

export function OperativoPage() {
  const [section, setSection] = useState('summary');
  const [window, setWindow] = useState<OpsWindow>('1h');
  const [selected, setSelected] = useState<string[]>(OPS_COMPONENTS.map(([key]) => key).filter(key => key !== 'push' && key !== 'ai_assistant'));
  const [reload, setReload] = useState(0);
  const latencyLoad = useCallback((options?: ActivityRequestInit) => fetchOpsLatency(window, selected, options), [window, selected]);
  const statusState = useRemote(`status:${reload}`, fetchOpsStatus, section !== 'incidents');
  const latencyState = useRemote(`${window}:${selected.join(',')}:${reload}`, latencyLoad, section !== 'incidents');
  const processState = useRemote(`processes:${reload}`, fetchCriticalProcesses, section !== 'incidents');
  const status = statusState.data, latency = latencyState.data, processes = processState.data;
  const measured = status?.components.filter(component => !status.monitoring_enabled || component.freshness !== 'stored') ?? [];
  const stored = status?.monitoring_enabled ? status.components.filter(component => component.freshness === 'stored') : [];
  const displayedStatuses = status?.components.map(component =>
    component.freshness === 'not_integrated' || component.freshness === 'stale' || component.freshness === 'no_data'
      ? null : component.status) ?? [];
  const overall = status?.overall ? getOpsStatus(status.overall) : null;
  const refreshing = (!status && !statusState.error) || (!latency && !latencyState.error) || (!processes && !processState.error);
  return <div className="ops-view tw:space-y-6 tw:text-base tw:leading-relaxed tw:text-ink">
    <header className="tw:flex tw:flex-wrap tw:items-start tw:justify-between tw:gap-4">
      <div><h1 className="tw:text-2xl tw:font-bold tw:tracking-tight tw:sm:text-3xl">Estado operativo</h1>
        <p className="tw:mt-2 tw:text-base tw:text-muted">Revisa la salud de los servicios y los problemas que requieren atención.</p></div>
      <button className="theme-toggle tw:min-h-11 tw:gap-2 tw:px-4 tw:text-sm tw:disabled:cursor-wait tw:disabled:opacity-70" type="button" disabled={refreshing} onClick={() => setReload(value => value+1)}>
        <span aria-hidden="true" className={refreshing ? 'tw:inline-block tw:motion-safe:animate-spin' : ''}>↻</span>
        {refreshing ? 'Actualizando…' : 'Actualizar estado'}
      </button>
    </header>
    <div className="section-tabs tw:flex tw:flex-wrap tw:gap-2" role="group" aria-label="Secciones del estado operativo">
      {[[ 'summary', 'Resumen' ], ['latency', 'Tiempos de respuesta'], ['processes', 'Procesos críticos'], ['incidents', 'Incidentes']].map(([key, label]) =>
        <button key={key} type="button" aria-pressed={section === key} onClick={() => setSection(key)} className={section === key
          ? 'tw:min-h-11 tw:cursor-pointer tw:rounded-xl tw:border-0 tw:bg-brand tw:px-5 tw:py-3 tw:text-sm tw:font-semibold tw:text-white tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-brand'
          : 'tw:min-h-11 tw:cursor-pointer tw:rounded-xl tw:border tw:border-solid tw:border-stroke tw:bg-panel tw:px-5 tw:py-3 tw:text-sm tw:font-semibold tw:text-muted tw:hover:bg-canvas tw:focus-visible:outline-2 tw:focus-visible:outline-offset-2 tw:focus-visible:outline-brand'}>{label}</button>)}
    </div>
    <section hidden={section !== 'summary'} aria-label="Resumen operativo" aria-busy={!status && !statusState.error}>
    {statusState.error && <div className="card" role="alert">{statusState.error}</div>}
    {!status && !statusState.error && <LoadingIndicator label="Consultando el estado de los servicios…" />}
    {status && <>
      <div className="ops-overview tw:mb-6 tw:space-y-4 tw:rounded-2xl tw:border tw:border-solid tw:border-stroke tw:bg-panel tw:p-6 tw:sm:p-8">
        <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3"><h2 className="tw:text-lg tw:font-bold">Resumen de los servicios</h2>
          <span className={`chip ${overall?.className ?? 'neutral'} tw:px-4 tw:py-2 tw:text-base`}>{status.monitoring_enabled && 'Monitoreo: '}{overall?.label ?? 'Sin datos de componentes'}</span></div>
        <p className="tw:text-muted">{status.overall === 'outage' ? 'Las mediciones recientes registran fallos técnicos. Revisa los componentes afectados.' : status.overall === 'degraded' ? 'Hay servicios con dificultades. Revisa sus observaciones para conocer el detalle.' : status.overall === 'operational' ? 'Los servicios con mediciones recientes responden correctamente.' : 'Aún no hay información suficiente para determinar el estado general.'}</p>
        <p className="tw:text-sm tw:text-muted">Los contadores incluyen todas las tarjetas, con mediciones actuales o valores anteriores.</p>
        <div className="tw:grid tw:grid-cols-2 tw:gap-3 tw:lg:grid-cols-4">{[['operational', 'Operativos'], ['degraded', 'Con dificultades'], ['outage', 'Fuera de servicio']].map(([key, label]) =>
          <div key={key} className={`ops-count ops-count-${key}`}><strong>{displayedStatuses.filter(value => value === key).length}</strong><span>{label}</span></div>)}
          <div className="ops-count"><strong>{displayedStatuses.filter(value => !value || !['operational', 'degraded', 'outage'].includes(value)).length}</strong><span>Sin estado disponible</span></div></div>
        <p className="tw:text-sm tw:text-muted">Última comprobación {opsDate(status.checked_at)} · Santiago</p>
      </div>
      <h2 className="tw:mb-2 tw:text-xl tw:font-bold">{status.monitoring_enabled ? 'Servicios con monitoreo conectado' : 'Servicios de la plataforma'}</h2>
      <p className="tw:mb-5 tw:text-sm tw:text-muted">Abre cada detalle para consultar sus mediciones.</p>
      <div className="tw:grid tw:gap-4 tw:lg:grid-cols-2 tw:xl:grid-cols-3">
        {[...measured].sort((a, b) => (a.status ? { outage: 0, degraded: 1, operational: 2 }[a.status] : 3) - (b.status ? { outage: 0, degraded: 1, operational: 2 }[b.status] : 3)).map(component => <OpsComponentCard key={component.key} component={component} />)}
      </div>
      {!!stored.length && <section className="tw:mt-8 tw:border-0 tw:border-t tw:border-solid tw:border-stroke tw:pt-6" aria-labelledby="stored-services-title">
        <h2 id="stored-services-title" className="tw:text-xl tw:font-bold">Otros servicios · valores anteriores</h2>
        <p className="tw:mb-5 tw:mt-2 tw:text-sm tw:text-muted">Sin medición actual conectada. Sus estados guardados también se cuentan en el resumen.</p>
        <div className="tw:grid tw:gap-4 tw:lg:grid-cols-2 tw:xl:grid-cols-3">{stored.map(component => <OpsComponentCard key={component.key} component={component} />)}</div>
      </section>}
    </>}
    </section>
    <section hidden={section !== 'latency'} aria-label="Tiempos de respuesta" aria-busy={!latency && !latencyState.error} className={panel}>
      <h2 className="tw:text-xl tw:font-bold">Tiempos de respuesta de los servicios</h2>
      <p className="tw:mb-5 tw:mt-2 tw:text-muted">Compara cuánto tarda cada servicio. Un tiempo menor representa una respuesta más rápida para esa medición.</p>
      <div className="ops-filter-bar tw:my-5 tw:flex tw:flex-wrap tw:items-end tw:gap-4">
      <label className="tw:grid tw:max-w-sm tw:gap-2 tw:font-semibold">Período de comparación <select className={selectStyle} value={window} onChange={event => setWindow(event.target.value as OpsWindow)}>
        <option value="1h">Última hora</option><option value="24h">Últimas 24 horas</option><option value="7d">Últimos 7 días</option>
      </select></label>
      <button className="theme-toggle tw:min-h-11" type="button" onClick={() => { setWindow('1h'); setSelected(OPS_COMPONENTS.map(([key]) => key).filter(key => key !== 'push' && key !== 'ai_assistant')); }}>Restablecer filtros</button>
      </div>
      <details className="ops-help tw:mb-5"><summary>Seleccionar servicios · {selected.length} seleccionados</summary>
      <fieldset className="tw:mt-4 tw:rounded-xl tw:border tw:border-solid tw:border-stroke tw:p-4"><legend className="tw:px-2 tw:font-semibold">Servicios que deseas comparar</legend>
        <div className="tw:flex tw:flex-wrap tw:gap-3">
          {OPS_COMPONENTS.map(([key, name]) => <label key={key} className="tw:flex tw:min-h-11 tw:cursor-pointer tw:items-center tw:gap-3 tw:rounded-lg tw:bg-canvas tw:px-3 tw:py-2">
            <input className="tw:h-4 tw:w-4 tw:accent-brand" type="checkbox" checked={selected.includes(key)} disabled={selected.length === 1 && selected.includes(key)}
              onChange={event => setSelected(values => event.target.checked ? [...values, key] : values.filter(value => value !== key))} /> {name}
          </label>)}
        </div>
      </fieldset>
      </details>
      <details className="ops-help ops-inline-help tw:mb-5"><summary>¿Qué significan p50 y p95?</summary><div className="tw:mt-3 tw:space-y-2"><p><strong>Tiempo habitual (p50)</strong> · La mitad de las mediciones tarda este tiempo o menos.</p>
        <p><strong>Tiempo para el 95 % (p95)</strong> · 95 de cada 100 mediciones terminan dentro de este tiempo.</p><p className="tw:text-muted">1.000 ms equivalen a un segundo.</p></div></details>
      {latencyState.error && <div role="alert">{latencyState.error}</div>}
      {!latency && !latencyState.error && <LoadingIndicator label="Consultando los tiempos de respuesta para tu selección…" />}
      {latency && <>
        <div className="ops-update tw:mb-5 tw:text-sm tw:text-muted">Ventana aplicada: {{ '1h': '1 hora', '24h': '24 horas', '7d': '7 días' }[latency.window]} · Última actualización {opsDate(latency.computed_at)} · Santiago</div>
        <div className="ops-chart">{latency.components.length ? <LatencyChart components={latency.components} /> : <p>Sin datos de latencia para esta selección.</p>}</div>
        <p className="tw:mt-3 tw:text-sm tw:text-muted">El gráfico compara p95 en milisegundos. Menos tiempo significa una respuesta más rápida.</p>
        {!!latency.missing_components?.length && <p>Sin datos: {latency.missing_components.map(key => OPS_COMPONENTS.find(([value]) => value === key)?.[1] ?? key).join(', ')}.</p>}
        <div className="ops-table-frame tw:mt-5 tw:overflow-x-auto"><table className={`${tableStyle} ops-latency-table`}>
          <thead><tr><th>Servicio</th><th>Qué se mide</th><th>Habitual (p50)</th><th>95 % (p95)</th><th>Mediciones</th><th>Actualización</th></tr></thead>
          <tbody>{latency.components.map(row => <tr key={row.key}>
            <td>{row.name}<div className="tw:mt-2 tw:text-sm tw:text-muted">{opsOrigin(row.data_origin)}</div></td>
            <td><details className="ops-row-help"><summary>Ver medición</summary><p className="tw:mt-2">{opsMeasurement(row.measurement_source ?? row.measurement_kind)}</p></details>{row.p95_ms == null && <p className="tw:mt-2 tw:text-sm tw:text-muted">Mínimo: {row.minimum_samples ?? 20} mediciones correctas.</p>}</td><td>{row.p50_ms == null ? 'Sin muestras suficientes' : `${row.p50_ms.toLocaleString('es-CL')} ms`}</td><td>{row.p95_ms == null ? 'Sin muestras suficientes' : `${row.p95_ms.toLocaleString('es-CL')} ms`}</td>
            <td>{row.sample_count.toLocaleString('es-CL')}{row.successful_sample_count != null && <p className="tw:mt-1 tw:text-muted">{row.successful_sample_count.toLocaleString('es-CL')} correctas</p>}</td><td>{opsDate(row.computed_at)}</td>
          </tr>)}</tbody>
        </table></div>
      </>}
    </section>
    <section hidden={section !== 'processes'} aria-label="Procesos críticos" aria-busy={!processes && !processState.error} className={panel}>
      <h2 className="tw:text-xl tw:font-bold">Procesos críticos</h2>
      <p className="tw:mb-4 tw:mt-2 tw:text-muted">Resultados de los recorridos completos, como SOS o consultas al asistente.</p>
      <details className="ops-help ops-inline-help tw:mb-5"><summary>Cómo interpretar los resultados</summary><div className="tw:mt-3 tw:space-y-2"><p><strong>Éxito en 24 horas</strong> · Porcentaje de ejecuciones que terminaron correctamente.</p><p><strong>Tiempo p95</strong> · Tiempo en segundos dentro del que terminan 95 de cada 100 ejecuciones.</p><p>Las comprobaciones sintéticas son ejecuciones de prueba para revisar el proceso.</p></div></details>
      <div className="ops-update tw:mb-4 tw:text-sm tw:text-muted">Última actualización {opsDate(processes?.computed_at)} · Santiago</div>
      {processState.error && <p role="alert">{processState.error}</p>}
      {!processes && !processState.error && <LoadingIndicator label="Consultando los procesos críticos…" />}
      {processes && !processes.processes.length && <p>Sin datos de procesos críticos. Estos recorridos todavía no tienen mediciones conectadas. Puedes consultar la API, la base de datos y la autenticación en Resumen.</p>}
      <div className="ops-table-frame tw:overflow-x-auto"><table className={`${tableStyle} ops-process-table`}>
        <thead><tr><th>Proceso</th><th>Recorrido y tipo de ejecución</th><th>Tiempo p95</th><th>Éxito · 24 h</th><th>Estado</th><th>Actualización</th></tr></thead>
        <tbody>{processes?.processes.map(process => <tr key={process.key}>
          <td>{process.name}<div className="tw:mt-2 tw:text-sm tw:text-muted">{opsOrigin(process.data_origin)}</div></td>
          <td>{process.chain}<div className="tw:mt-2 tw:text-sm tw:text-muted">{opsExecution(process.execution_kind)}</div></td>
          <td><span className="ops-number">{process.p95_seconds.toLocaleString('es-CL', { maximumFractionDigits: 1 })} s</span></td><td><span className="ops-number">{percent(process.success_24h)}</span><progress className="ops-success-bar" value={process.success_24h} max={1} aria-label={percent(process.success_24h)} /></td>
          <td><span className={`chip ${getOpsStatus(process.status).className}`}>{getOpsStatus(process.status).label}</span></td><td>{opsDate(process.computed_at)}</td>
        </tr>)}</tbody>
      </table></div>
    </section>
    <section hidden={section !== 'incidents'} aria-label="Incidentes operativos"><IncidentsPanel refreshKey={reload} active={section === 'incidents'} /></section>
    <details className="ops-help"><summary>Sobre las mediciones y su actualización</summary><div className="tw:mt-3 tw:space-y-2">
      <p>La información se consulta al entrar y se actualiza automáticamente mientras la sección está visible. Las nuevas mediciones pueden tardar hasta un minuto en aparecer. Las fechas se muestran en horario de Santiago.</p>
      <p>Los contadores suman los estados visibles de todos los servicios. Los valores anteriores se identifican en su propia sección. El indicador de monitoreo refleja únicamente los servicios medidos y no cambia por un valor anterior.</p>
      {status?.monitoring_enabled && <p>Los servicios no conectados conservan sus valores anteriores. Durante una suspensión del servidor no se registran comprobaciones. En Incidentes se pausa la actualización automática de indicadores para proteger los formularios.</p>}
    </div></details>
  </div>;
}

const panel = 'tw:rounded-2xl tw:border tw:border-solid tw:border-stroke tw:bg-panel tw:p-5 tw:shadow-sm tw:sm:p-8';
const selectStyle = 'tw:min-h-11 tw:rounded-xl tw:border tw:border-solid tw:border-stroke tw:bg-canvas tw:px-3 tw:py-2 tw:text-ink';
const tableStyle = 'ops-data-table tw:w-full tw:min-w-[800px] tw:border-collapse tw:text-left tw:text-sm tw:leading-relaxed tw:tabular-nums tw:[&_th]:bg-canvas tw:[&_th]:px-4 tw:[&_th]:py-4 tw:[&_th]:font-semibold tw:[&_th]:text-ink tw:[&_td]:border-0 tw:[&_td]:border-t tw:[&_td]:border-solid tw:[&_td]:border-stroke tw:[&_td]:px-4 tw:[&_td]:py-5';
