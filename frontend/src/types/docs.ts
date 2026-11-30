export interface UserItem { id: number; name: string; email: string; }
export interface DocumentSummary { id: number; title: string; source_filename?: string | null; owner_id: number; owner_name: string; permission: string; updated_at: string; }
export interface DocumentShareItem { id: number; document_id: number; shared_with_user_id: number; shared_with_email: string; shared_with_name: string; permission: string; }
export interface DocumentDetail extends DocumentSummary { content_html: string; created_at: string; shares: DocumentShareItem[]; }
export interface DocumentListResponse { owned: DocumentSummary[]; shared_with_me: DocumentSummary[]; }
