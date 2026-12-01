type Entry = { action: string; action_label?: string; module_label?: string; entity_name?: string; entity_type?: string | null; entity_id: string | null; before: Record<string, unknown> | null; after: Record<string, unknown> | null };
type IdentityEntry = { action: string; origin?: string; origin_label?: string; responsible_label?: string;
  actor: {admin_id?: string | null; name?: string | null; role?: string | null} };
export function auditOrigin(entry: IdentityEntry): string {
  if (entry.origin_label) return entry.origin_label;
  if (entry.actor.admin_id) return 'Consola de administración';
  if (entry.action.startsWith('app_preview.')) return 'Aplicación AgeCare';
  if (entry.action === 'auth.login' || entry.action === 'auth.login_failed') return 'Consola de administración';
  return 'Origen no registrado';
}
export function auditResponsible(entry: IdentityEntry): string {
  if (entry.responsible_label) return entry.responsible_label;
  if (entry.actor.name) return entry.actor.name;
  if (auditOrigin(entry) === 'Aplicación AgeCare') return 'Cuenta de la aplicación sin identificar';
  if (auditOrigin(entry) === 'Proceso automático') return 'Sistema';
  if (entry.actor.admin_id) return 'Cuenta de administración sin nombre';
  return auditOrigin(entry) === 'Consola de administración' ? 'Sin autenticación' : 'Sin identidad registrada';
}
export function formatAuditDate(value: string): string {
  return new Date(value.endsWith('Z') || /[+-]\d\d:\d\d$/.test(value) ? value : value + 'Z').toLocaleString('es-CL');
}
export function auditAction(entry: Entry): string { return entry.action_label || 'Cambio de datos'; }
export function auditModule(entry: Entry): string { return entry.module_label || 'Administración'; }
export function auditRecord(entry: Entry): string {
  const collections: Record<string, string> = {
    'end_users.demo_list': 'Listado de cuentas de la aplicación',
    'patients.demo_list': 'Listado de adultos mayores',
    'payments.read': 'Suscripciones y cobros',
    'payments.initialize': 'Conjunto de suscripciones y cobros',
    'metrics.linked_cohort_prepare': 'Seguimiento de cuentas y suscripciones',
    'metrics.unified_prepare': 'Escenario unificado de analítica',
  };
  if (collections[entry.action]) return collections[entry.action];
  const values = { ...entry.before, ...entry.after };
  const name = entry.entity_name || values.title || values.name || values.full_name || values.subject || values.slug;
  if (name) return String(name);
  if (entry.action === 'ticket.conversation_read') return 'Conversación de soporte';
  const types: Record<string, string> = {
    admin_user: 'Cuenta de la consola', demo_app_account: 'Cuenta de la aplicación',
    app_account: 'Cuenta de la aplicación', demo_app_patient: 'Adulto mayor', app_patient: 'Adulto mayor',
    game_app: 'Juego o aplicación', ticket: 'Ticket de soporte', content_item: 'Contenido editorial',
    news_candidate: 'Noticia recopilada', content_job: 'Trabajo de contenido',
    product: 'Producto', caregiver_profile: 'Perfil de cuidadora', moderation_item: 'Elemento de moderación',
    incident: 'Incidente operativo', system_setting: 'Parámetro de configuración', legal_version: 'Versión de documento legal',
    payment_dataset: 'Suscripciones y cobros', payment_subscription: 'Suscripción', payment_charge: 'Cobro',
    payment_subscriptions: 'Suscripción', payment_charges: 'Cobro',
    mfa_recovery: 'Solicitud de recuperación MFA', admin_mfa_recovery: 'Solicitud de recuperación MFA',
  };
  return types[entry.entity_type || ''] || (entry.entity_id ? 'Elemento identificado por su ID' : 'Sin elemento individual asociado');
}
export const AUDIT_ACTION_OPTIONS = [["games.create", "Creó un juego o aplicación"], ["games.update", "Modificó un juego o aplicación"], ["games.delete", "Eliminó un juego o aplicación"], ["games.activate", "Activó un juego o aplicación"], ["games.deactivate", "Desactivó un juego o aplicación"], ["games.toggle", "Cambió el estado de un juego o aplicación"], ["ticket.create", "Creó un ticket"], ["ticket.update", "Modificó un ticket"], ["ticket.reply", "Respondió un ticket"], ["ticket.email_retry", "Reintentó el correo de una respuesta"], ["ticket.email_delivery", "Registró el resultado del envío de una respuesta"], ["content.create", "Creó contenido"], ["content.update", "Modificó contenido"], ["content.publish", "Publicó contenido"], ["content.unpublish", "Retiró contenido"], ["content.delete", "Eliminó contenido"], ["marketplace.product_create", "Creó un producto"], ["marketplace.product_update", "Modificó un producto"], ["marketplace.caregiver_update", "Modificó un perfil de cuidador"], ["moderation.approve", "Aprobó contenido reportado"], ["moderation.reject", "Rechazó contenido reportado"], ["ops.incident_create", "Creó un incidente"], ["ops.incident_update", "Modificó un incidente"], ["settings.update", "Modificó la configuración"], ["legal.version_create", "Creó una versión de documento legal"], ["legal.version_publish", "Publicó un documento legal"], ["staff.create", "Creó una cuenta de administración"], ["staff.update", "Modificó una cuenta de administración"]];

AUDIT_ACTION_OPTIONS.push(['staff.delete', 'Eliminó una cuenta de administración']);
AUDIT_ACTION_OPTIONS.push(['content.publish_without_audio', 'Publicó contenido sin audio']);
AUDIT_ACTION_OPTIONS.push(['content.schedule_without_audio', 'Programó contenido con audio opcional']);
AUDIT_ACTION_OPTIONS.push(['payments.initialize', 'Preparó suscripciones y cobros de presentación'],
  ['metrics.unified_prepare', 'Unificó las fuentes de los indicadores de analítica'],
  ['metrics.linked_cohort_prepare', 'Preparó el seguimiento vinculado de cuentas y suscripciones'],
  ['payments.reprice', 'Actualizó el precio de renovación de una suscripción'],
  ['payments.read', 'Consultó suscripciones y cobros'],
  ['payments.cancel', 'Canceló la renovación de una suscripción'], ['payments.extend', 'Extendió el acceso de una suscripción'],
  ['payments.refund', 'Registró un reembolso simulado']);

AUDIT_ACTION_OPTIONS.push(
  ['end_users.demo_list', 'Consultó el listado de cuentas de prueba'],
  ['patients.demo_list', 'Consultó el listado de pacientes de prueba'],
  ['end_users.demo_read', 'Consultó una cuenta de prueba'],
  ['patients.demo_read', 'Consultó un paciente de prueba'],
  ['end_users.demo_deactivate', 'Desactivó una cuenta de prueba'],
  ['auth.login', 'Inició sesión'],
  ['auth.login_failed', 'Intento de acceso rechazado'],
  ['auth.password_reset_request', 'Solicitó recuperación de contraseña'],
  ['auth.password_reset', 'Restableció su contraseña'],
  ['ticket.conversation_read', 'Consultó una conversación de soporte'],
  ['content.approve', 'Aprobó el texto editorial'],
  ['content.audio_retry', 'Solicitó regenerar audio'],
  ['content.candidate_review', 'Revisó una noticia recopilada'],
  ['content.adaptation_request', 'Solicitó adaptar una noticia'],
  ['content.collection_request', 'Solicitó recopilar noticias'],
  ['content.news_import', 'Importó noticias desde un archivo'],
  ['ticket.survey_request', 'Solicitó enviar la encuesta de soporte'],
  ['ticket.survey_answer', 'Recibió una encuesta de soporte'],
  ['staff.invitation_accept', 'Aceptó la invitación a la consola'],
  ['staff.invitation_resend', 'Reenvió una invitación'],
  ['staff.invitation_cancel', 'Canceló una invitación'],
  ['staff.mfa_enable', 'Activó la verificación en dos pasos'],
  ['staff.mfa_disable', 'Desactivó la verificación en dos pasos'],
  ['staff.mfa_recovery', 'Renovó sus códigos de recuperación'],
  ['auth.mfa_recovery_request', 'Solicitó recuperar el acceso MFA'],
  ['auth.mfa_recovery_confirm', 'Confirmó por correo su solicitud MFA'],
  ['auth.mfa_recovery_failed', 'Verificación de recuperación MFA rechazada'],
  ['staff.mfa_recovery_approve', 'Aprobó el restablecimiento MFA'],
  ['staff.mfa_recovery_reject', 'Rechazó el restablecimiento MFA'],
);

export const AUDIT_ENTITIES = [
  ['demo_app_account', 'Cuenta de prueba de la app'], ['demo_app_patient', 'Paciente de prueba'],
  ['admin_user', 'Cuenta de administración'], ['game_app', 'Juego'], ['ticket', 'Ticket'],
  ['content_item', 'Contenido'], ['news_candidate', 'Noticia recopilada'], ['content_job', 'Trabajo de contenido'],
  ['product', 'Producto'], ['caregiver_profile', 'Perfil de cuidador'],
  ['moderation_item', 'Moderación'], ['incident', 'Incidente'],
  ['system_setting', 'Parámetro de configuración'], ['legal_version', 'Documento legal'],
];

export function auditReason(reason?: string): string {
  return ({ INVALID_CREDENTIALS: 'Correo o contraseña incorrectos', ACCOUNT_LOCKED: 'Cuenta bloqueada temporalmente',
    ADMIN_DISABLED: 'Cuenta desactivada', OTP_REQUIRED: 'Falta el segundo factor', OTP_INVALID: 'Segundo factor incorrecto o expirado',
    MFA_ENROLLMENT_REQUIRED: 'Debe configurar la verificación en dos pasos' } as Record<string, string>)[reason || ''] || '—';
}
AUDIT_ACTION_OPTIONS.push(
  ['app_preview.register', 'Creó una cuenta desde la app'],
  ['app_preview.patient_create', 'Agregó una ficha de adulto mayor desde la app'],
  ['app_preview.invite', 'Invitó al adulto mayor a habilitar su acceso'],
  ['app_preview.accept_invite', 'Activó el acceso del adulto mayor'],
  ['app_preview.subscribe', 'Registró un plan desde la app'],
  ['app_preview.caregiver_apply', 'Envió una postulación de cuidadora'],
  ['app_preview.care_request', 'Solicitó la participación de una cuidadora'],
  ['app_preview.care_decide', 'Respondió una solicitud de cuidado'],
  ['marketplace.certificate_review', 'Revisó un certificado de cuidadora'],
  ['marketplace.certificate_download', 'Consultó un certificado de cuidadora'],
);
