-- =====================================================================
-- OFFLINE EXAMINATION WORKFLOW — QUESTION-WISE SCAN LINKING (ADDITIVE)
-- =====================================================================
-- Additive only: no existing table, column or row is dropped or rewritten.

-- ---------------------------------------------------------------------------
-- Question-wise page linking
-- ---------------------------------------------------------------------------
-- Each scanned page is linked to the examination question it answers, so the
-- teacher workspace can show the exact scan next to the extracted text for
-- that question (instead of guessing by page position). A page whose question
-- cannot be determined confidently keeps question_id = NULL and is flagged for
-- teacher correction — it is never silently mapped to the wrong question.
ALTER TABLE bulk_pages ADD COLUMN IF NOT EXISTS question_id UUID REFERENCES questions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_bulk_pages_question ON bulk_pages(question_id);

-- A new manual-review reason: a page was read, but which question it answers
-- is uncertain (out-of-order answers, missing numbering, continuation pages).
-- Added here only; PostgreSQL forbids using a freshly added enum value in the
-- same transaction, and the application uses it in later transactions.
ALTER TYPE bulk_exception_type ADD VALUE IF NOT EXISTS 'Question Mapping Failed';
