# Ajaia Docs — Collaborative Document Editor

A lightweight Google Docs-inspired collaborative document editor built with **FastAPI** (Python), **SQLAlchemy + SQLite**, **Next.js (App Router + TypeScript + Tailwind CSS)**, and **Tiptap**.

## Features Implemented
- **Document Lifecycle:** Create new documents, rename titles, edit rich content, explicitly save changes, and reopen documents with persistence across page refreshes.
- **Rich-Text Editor (Tiptap):** Bold, Italic, Underline, Headings (H1, H2), Paragraphs, Bulleted Lists, and Numbered Lists, plus a clear read-only indicator for view-only access.
- **File Import & Validation:** Upload `.txt`, `.md`, and `.docx` files (up to **5 MB**) to create new editable documents. Unsupported file formats, empty files, and files exceeding 5 MB return clear error responses.
- **User Switcher & Sharing Permissions:** Seeded users (`Alice`, `Bob`, `Charlie`) with an instant active-user switcher, separate **Owned** and **Shared with Me** lists, and `viewer` vs. `editor` permission enforcement on both the UI and backend API.

## Seeded Users
- **Alice** (`alice@ajaia.test`) — Owner / Collaborator
- **Bob** (`bob@ajaia.test`) — Collaborator
- **Charlie** (`charlie@ajaia.test`) — Reviewer

## Running Locally

### Backend (FastAPI + SQLite)
1. Open terminal in `backend` and activate `.venv`: `.\.venv\Scripts\Activate.ps1`
2. Run tests: `python -m pytest -v`
3. Start API: `uvicorn app.main:app --reload --port 8000`

### Frontend (Next.js + Tiptap)
1. Open terminal in `frontend`
2. Ensure `.env.local` contains `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000`
3. Start dev server: `npm run dev` and open `http://localhost:3000`
