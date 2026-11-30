"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FileText, Plus, Upload, Share2, Save, Users, FolderOpen } from "lucide-react";
import RichEditor from "@/components/RichEditor";
import ShareModal from "@/components/ShareModal";
import { createDocument, fetchDocuments, fetchUsers, getDocument, shareDocument, updateDocument, uploadDocumentFile } from "@/lib/api";
import { DocumentDetail, DocumentListResponse, DocumentSummary, UserItem } from "@/types/docs";

export default function HomePage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [currentUserId, setCurrentUserId] = useState<number>(1);
  const [docList, setDocList] = useState<DocumentListResponse>({ owned: [], shared_with_me: [] });
  const [activeDoc, setActiveDoc] = useState<DocumentDetail | null>(null);
  const [titleDraft, setTitleDraft] = useState<string>("");
  const [htmlDraft, setHtmlDraft] = useState<string>("<p></p>");
  const [saving, setSaving] = useState<boolean>(false);
  const [uploading, setUploading] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadWorkspace = useCallback(async (userId: number, selectDocId?: number) => {
    setErrorMessage(null);
    try {
      const [fetchedUsers, list] = await Promise.all([fetchUsers(userId), fetchDocuments(userId)]);
      setUsers(fetchedUsers);
      setDocList(list);
      const all = [...list.owned, ...list.shared_with_me];
      const targetId = selectDocId ?? (all.some((d) => d.id === activeDoc?.id) ? activeDoc?.id : all[0]?.id);
      if (targetId) {
        const detail = await getDocument(userId, targetId);
        setActiveDoc(detail);
        setTitleDraft(detail.title);
        setHtmlDraft(detail.content_html);
      } else {
        setActiveDoc(null);
        setTitleDraft("");
        setHtmlDraft("<p></p>");
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to connect to backend");
    }
  }, [activeDoc?.id]);

  useEffect(() => { loadWorkspace(currentUserId); }, [currentUserId, loadWorkspace]);

  const handleSelectDoc = async (docId: number) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const detail = await getDocument(currentUserId, docId);
      setActiveDoc(detail);
      setTitleDraft(detail.title);
      setHtmlDraft(detail.content_html);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to load document");
    }
  };

  const handleCreateDoc = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const created = await createDocument(currentUserId, { title: "Untitled Document", content_html: "<p>Start writing...</p>" });
      await loadWorkspace(currentUserId, created.id);
      setStatusMessage("Created document");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to create document");
    }
  };

  const handleSaveDoc = async () => {
    if (!activeDoc) return;
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await updateDocument(currentUserId, activeDoc.id, { title: titleDraft.trim() || "Untitled Document", content_html: htmlDraft });
      setActiveDoc(updated);
      setTitleDraft(updated.title);
      await loadWorkspace(currentUserId, updated.id);
      setStatusMessage("Saved");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const imported = await uploadDocumentFile(currentUserId, file);
      await loadWorkspace(currentUserId, imported.id);
      setStatusMessage(`Imported "${file.name}"`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleShare = async (targetUserId: number, permission: "viewer" | "editor") => {
    if (!activeDoc) return;
    await shareDocument(currentUserId, activeDoc.id, { user_id: targetUserId, permission });
    const refreshed = await getDocument(currentUserId, activeDoc.id);
    setActiveDoc(refreshed);
    setStatusMessage("Sharing updated");
  };

  const canEdit = activeDoc?.permission === "owner" || activeDoc?.permission === "editor";
  const isOwner = activeDoc?.permission === "owner";

  const renderRow = (item: DocumentSummary, label: string) => (
    <button
      key={item.id}
      type="button"
      onClick={() => handleSelectDoc(item.id)}
      className={`w-full text-left rounded-lg px-3 py-2.5 border transition ${
        activeDoc?.id === item.id ? "bg-blue-50 border-blue-200" : "bg-white border-transparent hover:bg-slate-100"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-sm font-medium">{item.title}</span>
        <span className="shrink-0 rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase">{label}</span>
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500 truncate">Owner: {item.owner_name}</div>
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white"><FileText className="h-4 w-4" /></div>
          <div>
            <h1 className="text-sm font-bold">Ajaia Docs</h1>
            <p className="text-[11px] text-slate-500">Supports .txt, .md, .docx (max 5 MB)</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Users className="h-4 w-4 text-slate-500" />
            <select value={currentUserId} onChange={(e) => setCurrentUserId(Number(e.target.value))} className="bg-transparent text-xs font-semibold">
              {users.length === 0 ? <option value={1}>Alice (Owner)</option> : users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          </div>
          <button type="button" onClick={handleCreateDoc} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"><Plus className="h-4 w-4" />New Doc</button>
          <button type="button" disabled={uploading} onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold hover:bg-slate-50"><Upload className="h-4 w-4" />{uploading ? "Importing..." : "Import File"}</button>
          <input ref={fileInputRef} type="file" accept=".txt,.md,.docx" onChange={handleFileUpload} className="hidden" />
        </div>
      </header>

      {(errorMessage || statusMessage) && (
        <div className="px-5 pt-3">
          {errorMessage && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-800">{errorMessage}</div>}
          {statusMessage && !errorMessage && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs text-emerald-800">{statusMessage}</div>}
        </div>
      )}

      <div className="flex flex-1 min-h-0">
        <aside className="w-72 shrink-0 border-r border-slate-200 bg-white p-4 space-y-6 overflow-y-auto">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500 mb-2"><FolderOpen className="h-3.5 w-3.5" />Owned ({docList.owned.length})</div>
            <div className="space-y-1">{docList.owned.map((d) => renderRow(d, "Owner"))}</div>
          </div>
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-slate-500 mb-2"><Users className="h-3.5 w-3.5" />Shared with Me ({docList.shared_with_me.length})</div>
            <div className="space-y-1">{docList.shared_with_me.map((d) => renderRow(d, d.permission === "editor" ? "Editor" : "Viewer"))}</div>
          </div>
        </aside>

        <main className="flex-1 overflow-y-auto p-6">
          {!activeDoc ? (
            <div className="mx-auto mt-16 max-w-md rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <h2 className="text-base font-semibold">No document selected</h2>
              <button type="button" onClick={handleCreateDoc} className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white">Create First Document</button>
            </div>
          ) : (
            <div className="mx-auto max-w-4xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 shadow-sm">
                <div>
                  <input type="text" value={titleDraft} disabled={!canEdit} onChange={(e) => setTitleDraft(e.target.value)} className="rounded border border-transparent px-2 py-1 text-lg font-bold focus:border-blue-400 focus:outline-none disabled:bg-transparent" />
                  <div className="px-2 text-[11px] text-slate-500">Role: <strong>{activeDoc.permission}</strong> &bull; Owner: {activeDoc.owner_name}</div>
                </div>
                <div className="flex items-center gap-2">
                  {isOwner && <button type="button" onClick={() => setShowShareModal(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50"><Share2 className="h-4 w-4" />Share</button>}
                  {canEdit && <button type="button" disabled={saving} onClick={handleSaveDoc} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"><Save className="h-4 w-4" />{saving ? "Saving..." : "Save"}</button>}
                </div>
              </div>
              <RichEditor contentHtml={htmlDraft} editable={canEdit} onChangeHtml={setHtmlDraft} />
            </div>
          )}
        </main>
      </div>

      {showShareModal && activeDoc && (
        <ShareModal doc={activeDoc} users={users} currentUserId={currentUserId} onClose={() => setShowShareModal(false)} onShare={handleShare} />
      )}
    </div>
  );
}
