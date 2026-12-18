import { apiFetch } from "@/lib/api";

// Dạng user backend trả ở GET /auth/me và PUT /auth/profile (snake_case)
export interface ProfileUser {
  student_code: string;
  full_name: string;
  email: string;
  phone: string | null;
  major: string;
  class_name: string;
  admission_year: number;
  auth_provider?: string;
  last_synced_at?: string | null;
  last_sync_status?: string | null;
}

export async function fetchProfile(): Promise<ProfileUser> {
  const res = await apiFetch<{ user?: ProfileUser }>("/auth/me", { method: "GET" });
  if (!res?.user) throw new Error("Không đọc được hồ sơ.");
  return res.user;
}

export async function saveProfile(fullName: string, phone: string): Promise<ProfileUser> {
  const res = await apiFetch<{ user: ProfileUser }>("/auth/profile", {
    method: "PUT",
    body: { full_name: fullName, phone },
  });
  return res.user;
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await apiFetch("/auth/password", {
    method: "PUT",
    body: { current_password: currentPassword, new_password: newPassword },
  });
}
