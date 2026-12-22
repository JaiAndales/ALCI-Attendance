export const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
export function apiAssetUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try { return new URL(value, `${API_BASE.replace(/\/api\/?$/, '')}/`).toString(); }
  catch { return value; }
}

export class ApiError extends Error {
  status: number;
  details?: unknown;
  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      credentials: 'include',
      headers: { Accept: 'application/json', ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...init.headers },
    });
  } catch {
    throw new ApiError('The API could not be reached. Check that the backend is running.', 0);
  }
  const contentType = response.headers.get('content-type') || '';
  const body = contentType.includes('application/json') ? await response.json() : await response.text();
  if (!response.ok) throw new ApiError(typeof body?.error === 'string' ? body.error : `Request failed (${response.status}).`, response.status, body?.details);
  return body as T;
}

export type StudentStatus = 'active' | 'inactive' | 'graduated' | 'transferred' | 'archived';
export type Student = {
  id: string;
  student_code: string;
  first_name: string;
  middle_name: string | null;
  last_name: string;
  suffix: string | null;
  date_of_birth: string | null;
  sex: 'female' | 'male' | 'unspecified';
  grade_level_id: string;
  grade_level: string;
  section_id: string;
  section: string;
  school_year_id: string;
  school_year: string;
  guardian_id: string | null;
  guardian_name: string | null;
  guardian_relationship: string | null;
  guardian_contact_number: string | null;
  guardian_sms_enabled: boolean;
  address: string | null;
  profile_picture_url: string | null;
  status: StudentStatus;
  created_at: string;
  updated_at: string;
};
export type StudentInput = {
  firstName: string;
  middleName?: string;
  lastName: string;
  suffix?: string;
  dateOfBirth?: string;
  sex: 'female' | 'male' | 'unspecified';
  gradeLevelId: string;
  sectionName: string;
  schoolYearId: string;
  guardianName: string;
  guardianRelationship?: 'mother' | 'father' | 'parent' | 'guardian' | 'other';
  guardianContactNumber?: string | null;
  guardianSmsEnabled?: boolean;
  address?: string;
  profilePictureUrl?: string;
};
export type SchoolOptions = {
  schoolYears: Array<{ id: string; name: string; start_year: number; end_year: number; is_active: boolean }>;
  gradeLevels: Array<{ id: string; code: string; name: string; sort_order: number }>;
  sections: Array<{ id: string; name: string; grade_level_id: string; school_year_id: string }>;
};
