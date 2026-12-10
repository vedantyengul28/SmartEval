-- =====================================================================
-- OFFLINE EXAMINATION WORKFLOW — HARDENING (ADDITIVE)
-- =====================================================================
-- Additive only: no existing table, column or row is dropped or rewritten, so
-- the database can be migrated in place without a reset.

-- ---------------------------------------------------------------------------
-- Duplicate-upload protection
-- ---------------------------------------------------------------------------
-- A SHA-256 of every uploaded answer-sheet file. The upload endpoint refuses a
-- file whose hash already exists for the same assessment + uploader, which
-- catches the common "clicked upload twice" mistake without blocking a
-- different staff member from uploading the same class PDF.
ALTER TABLE bulk_job_files ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);

CREATE INDEX IF NOT EXISTS idx_bulk_files_content_hash
  ON bulk_job_files(content_hash);
