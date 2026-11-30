# Architecture and Design Decisions

## Tech Stack
- **Backend:** FastAPI + SQLAlchemy + SQLite (`backend/app/`), with automated API and permission tests in `backend/tests/test_docs.py`.
- **Frontend:** Next.js (App Router) + TypeScript + Tailwind CSS + Tiptap (`frontend/src/`).

## Key Tradeoffs and Scope Decisions
- **Explicit Save vs. Real-Time Sync:** Used explicit Save + SQLite persistence instead of WebSockets or CRDTs so edits and permission checks stay predictable and easy to verify within the assessment scope.
- **Scoped Editor Capabilities:** Focused on core formatting (Bold, Italic, Underline, H1/H2, paragraphs, bulleted/numbered lists) rather than full Google Docs features like comments, suggestion mode, version history, or complex tables.
- **Simulated User Switcher (`X-User-Id`):** Seeded demo accounts (`Alice`, `Bob`, `Charlie`) enable instant switching and role verification without full authentication/registration flows.
- **Backend + Frontend Access Control:** Document ownership and `viewer` vs. `editor` rules are enforced server-side (`403` on unauthorized `PATCH` or non-owner share) and reflected in the UI (`View-only access` and disabled controls for viewers).
