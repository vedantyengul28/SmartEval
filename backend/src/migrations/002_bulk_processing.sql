-- =====================================================================
-- BULK ANSWER-SHEET PROCESSING INFRASTRUCTURE
-- =====================================================================
-- This phase implements upload, storage, job tracking, per-file status and
-- the manual-review queue for class-wide scanned answer sheets.
--
-- OCR (TrOCR) and AI scoring are NOT implemented yet: jobs are created with
-- ocr_status = 'pending' and no pages are read or grouped. The schema leaves
-- room for a future AI/ML phase to populate detected roll numbers, page
-- counts and evaluation results without further migrations.

CREATE TYPE bulk_job_status AS ENUM ('Uploaded', 'Processing', 'Completed', 'Failed');
CREATE TYPE bulk_file_status AS ENUM ('Pending', 'Processing', 'Completed', 'Needs Review', 'Failed');
CREATE TYPE bulk_exception_type AS ENUM (
  'Student Identification Failed',
  'Missing Roll Number',
  'Invalid Student ID',
  'Unreadable Handwriting',
  'OCR Failure',
  'Processing Failure'
);
CREATE TYPE bulk_exception_severity AS ENUM ('high', 'medium', 'low');

CREATE TABLE IF NOT EXISTS bulk_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assessment_id UUID REFERENCES assessments(id) ON DELETE SET NULL,
  file_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(512) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  size_bytes BIGINT NOT NULL,
  status bulk_job_status NOT NULL DEFAULT 'Uploaded',
  total_pages INTEGER NOT NULL DEFAULT 0,
  processed_pages INTEGER NOT NULL DEFAULT 0,
  students_identified INTEGER NOT NULL DEFAULT 0,
  needs_review INTEGER NOT NULL DEFAULT 0,
  failed_pages INTEGER NOT NULL DEFAULT 0,
  -- 'pending' | 'in_progress' | 'done' — toggled by the future AI/ML phase.
  ocr_status VARCHAR(32) NOT NULL DEFAULT 'pending',
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bulk_jobs_teacher ON bulk_jobs(teacher_id, created_at DESC);

CREATE TABLE IF NOT EXISTS bulk_job_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES bulk_jobs(id) ON DELETE CASCADE,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(512) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  size_bytes BIGINT NOT NULL,
  status bulk_file_status NOT NULL DEFAULT 'Pending',
  detected_roll_no VARCHAR(64),
  student_id UUID REFERENCES students(id) ON DELETE SET NULL,
  retry_count INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bulk_files_job ON bulk_job_files(job_id);

CREATE TABLE IF NOT EXISTS bulk_exceptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  job_id UUID NOT NULL REFERENCES bulk_jobs(id) ON DELETE CASCADE,
  file_id UUID REFERENCES bulk_job_files(id) ON DELETE CASCADE,
  type bulk_exception_type NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  page INTEGER NOT NULL DEFAULT 0,
  scan_url VARCHAR(512) NOT NULL DEFAULT '',
  detected_roll_no VARCHAR(64),
  confidence NUMERIC(5,2) NOT NULL DEFAULT 0,
  problem TEXT NOT NULL DEFAULT '',
  detected_text TEXT NOT NULL DEFAULT '',
  suggested_student_id UUID REFERENCES students(id) ON DELETE SET NULL,
  severity bulk_exception_severity NOT NULL DEFAULT 'medium',
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  resolution TEXT,
  resolved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bulk_exceptions_job ON bulk_exceptions(job_id, resolved);

-- Reuse the shared updated_at trigger from migration 001.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['bulk_jobs','bulk_job_files'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_timestamp ON %I', t);
    EXECUTE format('CREATE TRIGGER set_timestamp BEFORE UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp()', t);
  END LOOP;
END $$;
