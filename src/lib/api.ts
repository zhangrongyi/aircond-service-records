"use client";
export class ApiError extends Error {
  constructor(public code: string, public status: number, public detail?: unknown) { super(code); }
}
export async function api<T = unknown>(url: string, method = "GET", body?: unknown, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method, ...init,
      ...(body instanceof FormData ? { body } : body !== undefined ? { body: JSON.stringify(body), headers: { "Content-Type": "application/json" } } : {}),
    });
  } catch { throw new ApiError("offline", 0); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? "unknown", res.status, data.detail);
  return data as T;
}
export const errorCode = (e: unknown) => (e instanceof ApiError ? e.code : "unknown");
