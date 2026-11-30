"use client";
import React, { useState } from "react";
import { X, Share2, Check } from "lucide-react";
import { DocumentDetail, UserItem } from "@/types/docs";

interface Props {
  doc: DocumentDetail;
  users: UserItem[];
  currentUserId: number;
  onClose: () => void;
  onShare: (targetUserId: number, permission: "viewer" | "editor") => Promise<void>;
}

export default function ShareModal({ doc, users, currentUserId, onClose, onShare }: Props) {
  const candidates = users.filter((u) => u.id !== currentUserId);
  const [selectedUserId, setSelectedUserId] = useState<number>(candidates[0]?.id ?? 2);
  const [permission, setPermission] = useState<"viewer" | "editor">("viewer");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);
    setSubmitting(true);
    try {
      await onShare(selectedUserId, permission);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to share");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2"><Share2 className="h-4 w-4 text-blue-600" /><h2 className="text-base font-semibold">Share &ldquo;{doc.title}&rdquo;</h2></div>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Teammate</label>
            <select value={selectedUserId} onChange={(e) => setSelectedUserId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {candidates.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Permission</label>
            <select value={permission} onChange={(e) => setPermission(e.target.value as "viewer" | "editor")} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              <option value="viewer">Viewer (Read-only)</option>
              <option value="editor">Editor (Can edit)</option>
            </select>
          </div>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
          {savedNotice && <p className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-700"><Check className="h-3.5 w-3.5" /> Access updated.</p>}
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="rounded-lg border border-slate-200 px-4 py-2 text-sm">Close</button>
            <button type="submit" disabled={submitting} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50">{submitting ? "Sharing..." : "Grant Access"}</button>
          </div>
        </form>
        <div className="mt-5 border-t border-slate-100 pt-4 space-y-1.5 text-xs">
          <div className="flex items-center justify-between rounded bg-slate-50 px-3 py-2"><span className="font-medium">{doc.owner_name}</span><span className="rounded bg-slate-200 px-2 py-0.5">owner</span></div>
          {doc.shares.map((s) => (
            <div key={s.id} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2">
              <span>{s.shared_with_name}</span>
              <span className="rounded bg-blue-100 px-2 py-0.5 font-medium text-blue-800">{s.permission}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
