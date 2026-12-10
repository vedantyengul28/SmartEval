-- =====================================================================
-- COMPLETE EXAMINATION WORKFLOW (offline + online)
-- =====================================================================
-- Adds the two missing roles (non-teaching staff, admin), a subjects
-- catalogue managed by admins, an explicit examination mode on assessments,
-- the submission source (online vs offline scans) and the per-page records
-- used to split a combined answer-sheet PDF and group pages per student.
--
-- NOTE: the new enum values are only ADDED here and never used in this same
-- migration, because PostgreSQL forbids using a freshly added enum value in
-- the transaction that created it.

-- ---- roles ---------------------------------------------------------------
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'staff';
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'admin';

-- ---- subjects (admin-managed catalogue) ----------------------------------
CREATE TABLE IF NOT EXISTS subjects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL UNIQUE,
  code VARCHAR(64) NOT NULL DEFAULT '',
  department VARCHAR(255) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---- examination mode on assessments -------------------------------------
-- 'online'  — students type/upload their answers in the portal.
-- 'offline' — students write on paper; staff scan and bulk-upload the sheets.
ALTER TABLE assessments ADD COLUMN IF NOT EXISTS mode VARCHAR(16) NOT NULL DEFAULT 'online';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'assessments_mode_check') THEN
    ALTER TABLE assessments
      ADD CONSTRAINT assessments_mode_check CHECK (mode IN ('online', 'offline'));
  END IF;
END $$;

-- ---- where a submission came from ----------------------------------------
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS source VARCHAR(16) NOT NULL DEFAULT 'online';

-- ---- per-page granularity for bulk uploads -------------------------------
ALTER TABLE bulk_job_files ADD COLUMN IF NOT EXISTS page_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE bulk_job_files ADD COLUMN IF NOT EXISTS group_count INTEGER NOT NULL DEFAULT 0;

-- One row per scanned page. Each page is independently OCR'd so its roll
-- number can be detected; pages sharing a roll number are grouped under the
-- same student (`group_key`) and linked to the created submission.
CREATE TABLE IF NOT EXISTS bulk_pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES bulk_jobs(id) ON DELETE CASCADE,
  file_id UUID NOT NULL REFERENCES bulk_job_files(id) ON DELETE CASCADE,
  page_number INTEGER NOT NULL,
  image_path VARCHAR(512) NOT NULL DEFAULT '',
  ocr_text TEXT NOT NULL DEFAULT '',
  ocr_confidence NUMERIC(5,4) NOT NULL DEFAULT 0,
  detected_roll_no VARCHAR(64),
  matched_student_id UUID REFERENCES students(id) ON DELETE SET NULL,
  submission_id UUID REFERENCES submissions(id) ON DELETE SET NULL,
  group_key VARCHAR(128),
  status VARCHAR(32) NOT NULL DEFAULT 'Pending',
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(file_id, page_number)
);

CREATE INDEX IF NOT EXISTS idx_bulk_pages_file ON bulk_pages(file_id, page_number);
CREATE INDEX IF NOT EXISTS idx_bulk_pages_job ON bulk_pages(job_id);
CREATE INDEX IF NOT EXISTS idx_bulk_pages_student ON bulk_pages(matched_student_id);

-- Reuse the shared updated_at trigger from migration 001.
DO $$
BEGIN
  EXECUTE 'DROP TRIGGER IF EXISTS set_timestamp ON bulk_pages';
  EXECUTE 'CREATE TRIGGER set_timestamp BEFORE UPDATE ON bulk_pages
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp()';
  EXECUTE 'DROP TRIGGER IF EXISTS set_timestamp ON subjects';
  EXECUTE 'CREATE TRIGGER set_timestamp BEFORE UPDATE ON subjects
    FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp()';
END $$;
