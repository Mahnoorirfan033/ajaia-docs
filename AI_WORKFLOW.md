# AI-Native Workflow Reflection

## How AI Assisted Development
- Scaffolded the FastAPI backend routes, database models, file import logic, `pytest` suite, Next.js + Tiptap UI components, and documentation drafts.
- Sped up initial implementation so more time could go into integration, debugging, and verification.

## Adjustments, Fixes, and Rejected Scope
- Fixed Python test path discovery (`tests/conftest.py` and `python -m pytest -v`) and installed `httpx2` to keep the backend test suite running cleanly on Windows Python 3.14.
- Intentionally skipped real-time multi-cursor collaboration and full auth workflows to keep the core editor, import, and sharing flows rock-solid.

## Verification
- Ran `python -m pytest -v` to verify document CRUD, `viewer` vs. `editor` permission checks, `.docx` file parsing, and invalid file rejections.
- Verified end-to-end behavior in the browser across `http://localhost:3000` and `http://127.0.0.1:8000` (creating/editing/saving + refresh persistence, file import, and user/role switching).
