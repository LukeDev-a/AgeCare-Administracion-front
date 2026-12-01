import { apiFetch } from './client';

export type CaregiverStatus = 'pending' | 'approved' | 'suspended' | 'rejected';

export interface Caregiver {
  caregiver_id: string;
  profession?: 'caregiver' | 'doctor';
  registration_number?: string | null;
  version?: number;
  name: string;
  zone: string;
  specialties: string[];
  languages: string[];
  certifications_count: number;
  certifications_verified?: boolean;
  reviews_count: number;
  rating_avg: number | null;
  status: CaregiverStatus;
  submitted_at: string;
  internal_note?: string | null;
}

export interface CaregiversListResponse {
  items: Caregiver[];
  total: number;
  page: number;
  page_size?: number;
}

export interface CaregiverListParams {
  profession?: 'caregiver' | 'doctor';
  page?: number;
  search?: string;
  status?: string;
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json();
    return data?.error?.message ?? fallback;
  } catch {
    return fallback;
  }
}

export async function fetchCaregivers(params: CaregiverListParams): Promise<CaregiversListResponse> {
  const query = new URLSearchParams({ page: String(params.page ?? 1), page_size: '25' });
  if (params.profession) query.set('profession', params.profession);
  if (params.search) query.set('q', params.search);
  if (params.status) query.set('status', params.status);
  const response = await apiFetch(`/marketplace/caregivers?${query}`);
  if (!response.ok) throw new Error('No fue posible cargar los perfiles de cuidadoras.');
  return response.json();
}

export async function fetchCaregiver(id: string): Promise<Caregiver> {
  const response = await apiFetch(`/marketplace/caregivers?caregiver_id=${encodeURIComponent(id)}`);
  if (!response.ok) throw new Error(await parseErrorMessage(response, 'No fue posible actualizar el perfil.'));
  const data: CaregiversListResponse = await response.json();
  if (!data.items[0]) throw new Error('El perfil ya no está disponible.');
  return data.items[0];
}

export async function updateCaregiverStatus(caregiverId: string, status: CaregiverStatus, reason?: string, version?: number): Promise<Caregiver> {
  const payload = { status, reason, ...(version != null ? {profile_version: version, decision_confirmed: true} : {}) };
  if (status === 'suspended' || status === 'rejected') payload.reason = reason ?? 'Perfil suspendido durante la revisión administrativa.';
  const response = await apiFetch(`/marketplace/caregivers/${caregiverId}`, { method: 'PATCH', body: JSON.stringify(payload) });
  if (!response.ok) throw new Error(await parseErrorMessage(response, 'No fue posible actualizar el perfil.'));
  return response.json();
}

export async function updateCaregiverNote(caregiverId: string, internalNote: string): Promise<Caregiver> {
  const response = await apiFetch(`/marketplace/caregivers/${caregiverId}`, {
    method: 'PATCH', body: JSON.stringify({ internal_note: internalNote }),
  });
  if (!response.ok) throw new Error(await parseErrorMessage(response, 'No fue posible guardar la nota interna.'));
  return response.json();
}

export interface CaregiverCertificate {
  id: string; filename: string; media_type: string; size_bytes: number;
  verified: boolean; version: number; verified_at: string | null;
  verified_by_name: string | null; review_note: string | null;
}

export async function fetchCaregiverCertificates(id: string): Promise<CaregiverCertificate[]> {
  const response = await apiFetch(`/marketplace/caregivers/${id}/certificates`);
  if (!response.ok) throw new Error(await parseErrorMessage(response, 'No fue posible consultar los certificados.'));
  return (await response.json()).items;
}

export async function downloadCaregiverCertificate(id: string, file: CaregiverCertificate): Promise<void> {
  const response = await apiFetch(`/marketplace/caregivers/${id}/certificates?certificate_id=${file.id}`);
  if (!response.ok) throw new Error(await parseErrorMessage(response, 'No fue posible descargar el certificado.'));
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a'); link.href = url; link.download = file.filename;
  link.click(); setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function reviewCaregiverCertificate(id: string, file: CaregiverCertificate, verified: boolean, note: string): Promise<Caregiver> {
  const response = await apiFetch(`/marketplace/caregivers/${id}`, {method:'PATCH', body:JSON.stringify({
    certificate_id:file.id, certificate_version:file.version, certificate_verified:verified,
    verification_confirmed:true, verification_note:note,
  })});
  if (!response.ok) throw new Error(await parseErrorMessage(response, 'No fue posible registrar la revisión.'));
  return response.json();
}
