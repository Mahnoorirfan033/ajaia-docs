import html
import io
import os
import re
from typing import Optional
from docx import Document as DocxDocument
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from .database import Base, SessionLocal, engine, get_db
from .models import Document, DocumentShare, User
from .schemas import (
    DocumentCreate,
    DocumentDetail,
    DocumentShareCreate,
    DocumentShareOut,
    DocumentSummary,
    DocumentUpdate,
    UserOut,
)

MAX_UPLOAD_BYTES = 5 * 1024 * 1024
ALLOWED_EXTENSIONS = {".txt", ".md", ".docx"}

SEED_USERS = [
    {"name": "Alice (Owner)", "email": "alice@ajaia.test"},
    {"name": "Bob (Collaborator)", "email": "bob@ajaia.test"},
    {"name": "Charlie (Reviewer)", "email": "charlie@ajaia.test"},
]


def seed_users(db: Session):
    for u in SEED_USERS:
        exists = db.query(User).filter(User.email == u["email"]).first()
        if not exists:
            db.add(User(name=u["name"], email=u["email"]))
    db.commit()


def init_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_users(db)
    finally:
        db.close()


init_db()

app = FastAPI(title="Ajaia Collaborative Docs API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def get_current_user(
    x_user_id: Optional[int] = Header(default=None, alias="X-User-Id"),
    db: Session = Depends(get_db),
) -> User:
    target_id = x_user_id if x_user_id is not None else 1
    user = db.query(User).filter(User.id == target_id).first()
    if not user:
        user = db.query(User).order_by(User.id.asc()).first()
    if not user:
        raise HTTPException(status_code=400, detail="No active user available")
    return user


def get_doc_and_role(db: Session, doc_id: int, user: User) -> tuple[Document, str]:
    doc = db.query(Document).filter(Document.id == doc_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    if doc.owner_id == user.id:
        return doc, "owner"
    share = (
        db.query(DocumentShare)
        .filter(DocumentShare.document_id == doc_id, DocumentShare.shared_with_user_id == user.id)
        .first()
    )
    if share:
        return doc, share.permission
    raise HTTPException(status_code=403, detail="You do not have access to this document")


def format_inline_markdown(text: str) -> str:
    escaped = html.escape(text)
    escaped = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"\*(.+?)\*", r"<em>\1</em>", escaped)
    return escaped


def markdown_to_html(md_text: str) -> str:
    lines = md_text.splitlines()
    blocks: list[str] = []
    in_ul = False
    in_ol = False

    def close_lists():
        nonlocal in_ul, in_ol
        if in_ul:
            blocks.append("</ul>")
            in_ul = False
        if in_ol:
            blocks.append("</ol>")
            in_ol = False

    for raw in lines:
        line = raw.strip()
        if not line:
            close_lists()
            continue
        if line.startswith("### "):
            close_lists()
            blocks.append(f"<h3>{format_inline_markdown(line[4:])}</h3>")
        elif line.startswith("## "):
            close_lists()
            blocks.append(f"<h2>{format_inline_markdown(line[3:])}</h2>")
        elif line.startswith("# "):
            close_lists()
            blocks.append(f"<h1>{format_inline_markdown(line[2:])}</h1>")
        elif line.startswith(("- ", "* ")):
            if in_ol:
                blocks.append("</ol>")
                in_ol = False
            if not in_ul:
                blocks.append("<ul>")
                in_ul = True
            blocks.append(f"<li>{format_inline_markdown(line[2:])}</li>")
        elif re.match(r"^\d+\.\s+", line):
            if in_ul:
                blocks.append("</ul>")
                in_ul = False
            if not in_ol:
                blocks.append("<ol>")
                in_ol = True
            item_text = re.sub(r"^\d+\.\s+", "", line)
            blocks.append(f"<li>{format_inline_markdown(item_text)}</li>")
        else:
            close_lists()
            blocks.append(f"<p>{format_inline_markdown(line)}</p>")

    close_lists()
    return "".join(blocks) if blocks else "<p></p>"


def txt_to_html(text: str) -> str:
    paragraphs = [p.strip() for p in re.split(r"\r?\n\s*\r?\n", text) if p.strip()]
    if not paragraphs:
        return "<p></p>"
    return "".join(f"<p>{html.escape(p).replace(chr(10), '<br>')}</p>" for p in paragraphs)


def docx_to_html(raw_bytes: bytes) -> str:
    doc = DocxDocument(io.BytesIO(raw_bytes))
    parts: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        style_name = (para.style.name or "").lower() if para.style else ""
        if "heading 1" in style_name:
            parts.append(f"<h1>{html.escape(text)}</h1>")
        elif "heading 2" in style_name:
            parts.append(f"<h2>{html.escape(text)}</h2>")
        elif "heading 3" in style_name:
            parts.append(f"<h3>{html.escape(text)}</h3>")
        else:
            parts.append(f"<p>{html.escape(text)}</p>")
    return "".join(parts) if parts else "<p></p>"


def serialize_summary(doc: Document, permission: str) -> DocumentSummary:
    return DocumentSummary(
        id=doc.id,
        title=doc.title,
        source_filename=doc.source_filename,
        owner_id=doc.owner_id,
        owner_name=doc.owner.name if doc.owner else "Unknown",
        permission=permission,
        updated_at=doc.updated_at,
    )


def serialize_detail(doc: Document, permission: str, db: Session) -> DocumentDetail:
    shares_rows = (
        db.query(DocumentShare)
        .filter(DocumentShare.document_id == doc.id)
        .all()
    )
    shares_out = [
        DocumentShareOut(
            id=s.id,
            document_id=s.document_id,
            shared_with_user_id=s.shared_with_user_id,
            shared_with_email=s.shared_with_user.email if s.shared_with_user else "",
            shared_with_name=s.shared_with_user.name if s.shared_with_user else "",
            permission=s.permission,
        )
        for s in shares_rows
    ]
    return DocumentDetail(
        id=doc.id,
        title=doc.title,
        content_html=doc.content_html,
        source_filename=doc.source_filename,
        owner_id=doc.owner_id,
        owner_name=doc.owner.name if doc.owner else "Unknown",
        permission=permission,
        created_at=doc.created_at,
        updated_at=doc.updated_at,
        shares=shares_out,
    )


@app.get("/health")
def health_check(db: Session = Depends(get_db)):
    return {"status": "ok", "seeded_users": db.query(User).count()}


@app.get("/users", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db)):
    return db.query(User).order_by(User.id.asc()).all()


@app.get("/documents")
def list_documents(
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    owned_docs = (
        db.query(Document)
        .filter(Document.owner_id == user.id)
        .order_by(Document.updated_at.desc())
        .all()
    )
    shared_entries = (
        db.query(DocumentShare)
        .filter(DocumentShare.shared_with_user_id == user.id)
        .all()
    )
    shared_docs = []
    for entry in shared_entries:
        if entry.document and entry.document.owner_id != user.id:
            shared_docs.append(serialize_summary(entry.document, entry.permission))
    shared_docs.sort(key=lambda d: d.updated_at, reverse=True)

    return {
        "owned": [serialize_summary(d, "owner") for d in owned_docs],
        "shared_with_me": shared_docs,
    }


@app.post("/documents", response_model=DocumentDetail, status_code=201)
def create_document(
    payload: DocumentCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc = Document(
        title=payload.title.strip() or "Untitled Document",
        content_html=payload.content_html or "<p></p>",
        owner_id=user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return serialize_detail(doc, "owner", db)


@app.get("/documents/{doc_id}", response_model=DocumentDetail)
def get_document(
    doc_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc, role = get_doc_and_role(db, doc_id, user)
    return serialize_detail(doc, role, db)


@app.patch("/documents/{doc_id}", response_model=DocumentDetail)
def update_document(
    doc_id: int,
    payload: DocumentUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc, role = get_doc_and_role(db, doc_id, user)
    if role not in ("owner", "editor"):
        raise HTTPException(status_code=403, detail="View-only users cannot edit this document")

    if payload.title is not None:
        cleaned_title = payload.title.strip()
        if not cleaned_title:
            raise HTTPException(status_code=400, detail="Title cannot be empty")
        doc.title = cleaned_title
    if payload.content_html is not None:
        doc.content_html = payload.content_html

    db.commit()
    db.refresh(doc)
    return serialize_detail(doc, role, db)


@app.post("/documents/{doc_id}/share", response_model=DocumentShareOut)
def share_document(
    doc_id: int,
    payload: DocumentShareCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    doc, role = get_doc_and_role(db, doc_id, user)
    if role != "owner":
        raise HTTPException(status_code=403, detail="Only the document owner can share this document")

    target_user: Optional[User] = None
    if payload.user_id is not None:
        target_user = db.query(User).filter(User.id == payload.user_id).first()
    elif payload.email:
        target_user = db.query(User).filter(User.email == payload.email.strip().lower()).first()

    if not target_user:
        raise HTTPException(status_code=404, detail="Target user not found")
    if target_user.id == user.id:
        raise HTTPException(status_code=400, detail="You already own this document")

    existing = (
        db.query(DocumentShare)
        .filter(DocumentShare.document_id == doc_id, DocumentShare.shared_with_user_id == target_user.id)
        .first()
    )
    if existing:
        existing.permission = payload.permission
        share = existing
    else:
        share = DocumentShare(
            document_id=doc_id,
            shared_with_user_id=target_user.id,
            permission=payload.permission,
        )
        db.add(share)

    db.commit()
    db.refresh(share)
    return DocumentShareOut(
        id=share.id,
        document_id=share.document_id,
        shared_with_user_id=share.shared_with_user_id,
        shared_with_email=target_user.email,
        shared_with_name=target_user.name,
        permission=share.permission,
    )


@app.post("/documents/upload", response_model=DocumentDetail, status_code=201)
async def upload_document(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename:
        raise HTTPException(status_code=400, detail="Filename is required")

    ext = os.path.splitext(file.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file type. Supported formats: .txt, .md, .docx",
        )

    raw_bytes = await file.read()
    if len(raw_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds the 5 MB limit")

    if ext == ".txt":
        decoded = raw_bytes.decode("utf-8", errors="replace")
        html_content = txt_to_html(decoded)
    elif ext == ".md":
        decoded = raw_bytes.decode("utf-8", errors="replace")
        html_content = markdown_to_html(decoded)
    else:
        try:
            html_content = docx_to_html(raw_bytes)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Could not parse .docx file: {exc}")

    base_title = os.path.splitext(os.path.basename(file.filename))[0].strip() or "Imported Document"
    doc = Document(
        title=base_title[:255],
        content_html=html_content,
        source_filename=file.filename,
        owner_id=user.id,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return serialize_detail(doc, "owner", db)
