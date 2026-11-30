from datetime import datetime
from typing import Literal, Optional
from pydantic import BaseModel, Field


class UserOut(BaseModel):
    id: int
    name: str
    email: str

    class Config:
        from_attributes = True


class DocumentCreate(BaseModel):
    title: str = Field(default="Untitled Document", min_length=1, max_length=255)
    content_html: str = Field(default="<p></p>")


class DocumentUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=255)
    content_html: Optional[str] = None


class DocumentShareCreate(BaseModel):
    user_id: Optional[int] = None
    email: Optional[str] = None
    permission: Literal["viewer", "editor"] = "viewer"


class DocumentShareOut(BaseModel):
    id: int
    document_id: int
    shared_with_user_id: int
    shared_with_email: str
    shared_with_name: str
    permission: str


class DocumentSummary(BaseModel):
    id: int
    title: str
    source_filename: Optional[str] = None
    owner_id: int
    owner_name: str
    permission: str
    updated_at: datetime

    class Config:
        from_attributes = True


class DocumentDetail(DocumentSummary):
    content_html: str
    created_at: datetime
    shares: list[DocumentShareOut] = []
