export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") || "http://localhost:8000/api/v1";

export const SDK_URL =
  process.env.NEXT_PUBLIC_SDK_URL || "http://localhost:8000/sdk/consentbridge.js";

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

export async function ensureCsrfToken(): Promise<string | null> {
  const existing = getCookie("csrftoken");
  if (existing) return existing;
  const res = await fetch(`${API_BASE_URL}/auth/csrf/`, {
    method: "GET",
    credentials: "include",
  });
  if (res.ok) {
    const data = await res.json().catch(() => ({}));
    return data.csrfToken || getCookie("csrftoken");
  }
  return getCookie("csrftoken");
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const csrf = await ensureCsrfToken();
    if (csrf) {
      headers.set("X-CSRFToken", csrf);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const detail =
      (parsed && typeof parsed.detail === "string" && parsed.detail) ||
      (parsed && JSON.stringify(parsed)) ||
      `Request failed (${response.status})`;
    throw new Error(detail);
  }

  return parsed as T;
}

export interface Company {
  id: string;
  name: string;
  slug: string;
  industry: string;
  domain: string;
  dpo_name: string;
  dpo_email: string;
  plan: "starter" | "growth" | "enterprise";
  status: "active" | "onboarding" | "suspended";
  is_demo: boolean;
  created_at: string;
  updated_at?: string;
  stats?: {
    users_count: number;
    purposes_count: number;
    principals_count: number;
    consent_records_count: number;
    consent_events_count: number;
  };
}

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: "super_admin" | "admin" | "compliance_manager" | "viewer";
  is_active: boolean;
  company: Company | null;
  created_at: string;
}

export interface Purpose {
  id: string;
  code: string;
  title: string;
  description: string;
  data_categories: string[];
  legal_basis: "consent" | "contract" | "legal_obligation" | "legitimate_interest";
  requires_choice: boolean;
  retention_days: number;
  is_active: boolean;
  created_at: string;
}

export interface NoticeVersion {
  id: string;
  title: string;
  version_number: number;
  summary: string;
  body: string;
  status: "draft" | "published" | "archived";
  purpose_ids: string[];
  purpose_snapshot: Array<{
    id: string;
    code: string;
    title: string;
    description: string;
    data_categories: string[];
    legal_basis: string;
    requires_choice: boolean;
    retention_days: number;
  }>;
  published_at: string | null;
  created_at: string;
}
