import { DocumentDetail, DocumentListResponse, DocumentShareItem, UserItem } from "@/types/docs";
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

async function apiFetch<T>(path: string, userId: number, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers || {});
  headers.set("X-User-Id", String(userId));
  if (!(init.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers, cache: "no-store" });
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try { const err = await res.json(); if (err?.detail) detail = String(err.detail); } catch {}
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export const fetchUsers = (userId = 1) => apiFetch<UserItem[]>("/users", userId);
export const fetchDocuments = (userId: number) => apiFetch<DocumentListResponse>("/documents", userId);
export const createDocument = (userId: number, payload: { title: string; content_html?: string }) =>
  apiFetch<DocumentDetail>("/documents", userId, { method: "POST", body: JSON.stringify(payload) });
export const getDocument = (userId: number, docId: number) => apiFetch<DocumentDetail>(`/documents/${docId}`, userId);
export const updateDocument = (userId: number, docId: number, payload: { title?: string; content_html?: string }) =>
  apiFetch<DocumentDetail>(`/documents/${docId}`, userId, { method: "PATCH", body: JSON.stringify(payload) });
export const shareDocument = (userId: number, docId: number, payload: { user_id: number; permission: "viewer" | "editor" }) =>
  apiFetch<DocumentShareItem>(`/documents/${docId}/share`, userId, { method: "POST", body: JSON.stringify(payload) });
export const uploadDocumentFile = (userId: number, file: File) => {
  const formData = new FormData();
  formData.append("file", file);
  return apiFetch<DocumentDetail>("/documents/upload", userId, { method: "POST", body: formData });
};
