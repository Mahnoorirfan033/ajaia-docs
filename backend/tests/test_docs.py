import io
from docx import Document as DocxDocument
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app, seed_users


def make_test_client():
    engine = create_engine(
        "sqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    Base.metadata.create_all(bind=engine)

    db = TestingSessionLocal()
    seed_users(db)
    db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    return TestClient(app)


def test_create_edit_and_list_owned_documents():
    client = make_test_client()
    res = client.post(
        "/documents",
        headers={"X-User-Id": "1"},
        json={"title": "Product Spec", "content_html": "<p>Initial draft</p>"},
    )
    assert res.status_code == 201
    doc_id = res.json()["id"]

    patch_res = client.patch(
        f"/documents/{doc_id}",
        headers={"X-User-Id": "1"},
        json={"title": "Product Spec v2", "content_html": "<p><strong>Updated</strong> draft</p>"},
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["title"] == "Product Spec v2"

    list_res = client.get("/documents", headers={"X-User-Id": "1"})
    assert list_res.status_code == 200
    assert len(list_res.json()["owned"]) == 1


def test_sharing_viewer_vs_editor_and_unauthorized_access():
    client = make_test_client()
    doc_id = client.post(
        "/documents",
        headers={"X-User-Id": "1"},
        json={"title": "Shared Notes", "content_html": "<p>Hello</p>"},
    ).json()["id"]

    assert client.get(f"/documents/{doc_id}", headers={"X-User-Id": "3"}).status_code == 403

    share_res = client.post(
        f"/documents/{doc_id}/share",
        headers={"X-User-Id": "1"},
        json={"user_id": 2, "permission": "viewer"},
    )
    assert share_res.status_code == 200

    assert client.get(f"/documents/{doc_id}", headers={"X-User-Id": "2"}).status_code == 200
    assert (
        client.patch(
            f"/documents/{doc_id}",
            headers={"X-User-Id": "2"},
            json={"content_html": "<p>Blocked edit</p>"},
        ).status_code
        == 403
    )

    client.post(
        f"/documents/{doc_id}/share",
        headers={"X-User-Id": "1"},
        json={"user_id": 2, "permission": "editor"},
    )
    edit_res = client.patch(
        f"/documents/{doc_id}",
        headers={"X-User-Id": "2"},
        json={"content_html": "<p>Editor update</p>"},
    )
    assert edit_res.status_code == 200


def test_file_upload_docx_and_reject_unsupported():
    client = make_test_client()

    buf = io.BytesIO()
    docx_file = DocxDocument()
    docx_file.add_heading("Meeting Notes", level=1)
    docx_file.add_paragraph("Action item one.")
    docx_file.save(buf)
    buf.seek(0)

    ok_res = client.post(
        "/documents/upload",
        headers={"X-User-Id": "1"},
        files={"file": ("notes.docx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")},
    )
    assert ok_res.status_code == 201
    assert "Meeting Notes" in ok_res.json()["content_html"]

    bad_res = client.post(
        "/documents/upload",
        headers={"X-User-Id": "1"},
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert bad_res.status_code == 400
