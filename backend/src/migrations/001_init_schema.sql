-- SmartEval PostgreSQL Schema
-- All tables use UUID primary keys via uuid-ossp extension.

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =====================================================================
-- USERS & STUDENTS / TEACHERS
-- =====================================================================

CREATE TYPE user_role AS ENUM ('teacher', 'student');

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role user_role NOT NULL,
  title VARCHAR(255),
  department VARCHAR(255),
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  roll_no VARCHAR(64) NOT NULL UNIQUE,
  program VARCHAR(255) NOT NULL DEFAULT '',
  division VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_students_roll_no ON students(roll_no);

-- =====================================================================
-- ASSESSMENTS & QUESTIONS
-- =====================================================================

CREATE TYPE assessment_status AS ENUM ('Draft', 'Active', 'Processing', 'Completed', 'Published');
CREATE TYPE question_type AS ENUM ('text', 'handwritten', 'programming');

CREATE TABLE IF NOT EXISTS assessments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title VARCHAR(255) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  total_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  status assessment_status NOT NULL DEFAULT 'Draft',
  start_time TIMESTAMPTZ,
  due_date TIMESTAMPTZ,
  max_attempts INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assessments_teacher ON assessments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_assessments_status ON assessments(status);
CREATE INDEX IF NOT EXISTS idx_assessments_due_date ON assessments(due_date);

CREATE TABLE IF NOT EXISTS assessment_enrollments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assessment_id, student_id)
);

CREATE INDEX IF NOT EXISTS idx_enrollments_student ON assessment_enrollments(student_id);

CREATE TABLE IF NOT EXISTS questions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  text TEXT NOT NULL,
  type question_type NOT NULL,
  max_marks NUMERIC(10,2) NOT NULL,
  model_answer TEXT NOT NULL DEFAULT '',
  expected_concepts TEXT[] NOT NULL DEFAULT '{}',
  keywords TEXT[] NOT NULL DEFAULT '{}',
  language VARCHAR(64),
  starter_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assessment_id, number)
);

CREATE INDEX IF NOT EXISTS idx_questions_assessment ON questions(assessment_id);

CREATE TABLE IF NOT EXISTS rubric_criteria (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  criteria TEXT NOT NULL,
  marks NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS test_cases (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  label VARCHAR(255) NOT NULL,
  input TEXT NOT NULL,
  expected_output TEXT NOT NULL,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- SUBMISSIONS & ANSWERS
-- =====================================================================

CREATE TYPE evaluation_status AS ENUM (
  'Submitted',
  'Processing',
  'AI Evaluated',
  'Needs Review',
  'Approved',
  'Published',
  'Failed'
);

CREATE TABLE IF NOT EXISTS submissions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  status evaluation_status NOT NULL DEFAULT 'Submitted',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assessment_id, student_id, attempt_number)
);

CREATE INDEX IF NOT EXISTS idx_submissions_student ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_assessment ON submissions(assessment_id);
CREATE INDEX IF NOT EXISTS idx_submissions_status ON submissions(status);

CREATE TABLE IF NOT EXISTS answers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_text TEXT,
  code TEXT,
  language VARCHAR(64),
  ocr_text TEXT,
  ocr_confidence NUMERIC(5,4),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(submission_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_answers_submission ON answers(submission_id);

CREATE TABLE IF NOT EXISTS uploaded_files (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  answer_id UUID NOT NULL REFERENCES answers(id) ON DELETE CASCADE,
  original_name VARCHAR(255) NOT NULL,
  stored_name VARCHAR(255) NOT NULL,
  stored_path VARCHAR(512) NOT NULL,
  mime_type VARCHAR(128) NOT NULL,
  size_bytes BIGINT NOT NULL,
  page_count INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS answer_drafts (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  assessment_id UUID NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
  answer_text TEXT,
  code TEXT,
  language VARCHAR(64),
  file_name VARCHAR(255),
  saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(assessment_id, student_id, question_id)
);

-- =====================================================================
-- EVALUATIONS & REVIEWS & RESULTS
-- =====================================================================

CREATE TABLE IF NOT EXISTS ai_evaluations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  answer_id UUID NOT NULL UNIQUE REFERENCES answers(id) ON DELETE CASCADE,
  suggested_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  max_marks NUMERIC(10,2) NOT NULL DEFAULT 0,
  confidence NUMERIC(5,4) NOT NULL DEFAULT 0,
  similarity NUMERIC(5,4),
  matched_concepts TEXT[] NOT NULL DEFAULT '{}',
  missing_concepts TEXT[] NOT NULL DEFAULT '{}',
  feedback TEXT NOT NULL DEFAULT '',
  model VARCHAR(255),
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rubric_scores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ai_evaluation_id UUID NOT NULL REFERENCES ai_evaluations(id) ON DELETE CASCADE,
  criterion_id UUID NOT NULL REFERENCES rubric_criteria(id) ON DELETE CASCADE,
  criteria TEXT NOT NULL,
  max_marks NUMERIC(10,2) NOT NULL,
  score NUMERIC(10,2) NOT NULL DEFAULT 0,
  comment TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS test_results (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  ai_evaluation_id UUID REFERENCES ai_evaluations(id) ON DELETE CASCADE,
  test_case_id UUID REFERENCES test_cases(id) ON DELETE CASCADE,
  label VARCHAR(255),
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  runtime_ms INTEGER,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS teacher_reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  answer_id UUID NOT NULL UNIQUE REFERENCES answers(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  final_marks NUMERIC(10,2) NOT NULL,
  feedback TEXT NOT NULL DEFAULT '',
  comments TEXT NOT NULL DEFAULT '',
  accepted_ai BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS status_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  submission_id UUID NOT NULL REFERENCES submissions(id) ON DELETE CASCADE,
  old_status evaluation_status,
  new_status evaluation_status NOT NULL,
  changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_status_history_submission ON status_history(submission_id);

-- =====================================================================
-- NOTIFICATIONS & ACTIVITY
-- =====================================================================

CREATE TYPE notification_type AS ENUM ('review', 'success', 'info', 'error');

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  audience user_role,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  type notification_type NOT NULL DEFAULT 'info',
  href VARCHAR(512),
  read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, read);

CREATE TYPE activity_type AS ENUM ('ai', 'edit', 'publish', 'submission');

CREATE TABLE IF NOT EXISTS activity_log (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type activity_type NOT NULL,
  title VARCHAR(255) NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- =====================================================================
-- TRIGGER: auto-update updated_at on all tables
-- =====================================================================

CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','students','assessments','questions','submissions','answers','answer_drafts'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS set_timestamp ON %I', t);
    EXECUTE format('CREATE TRIGGER set_timestamp BEFORE UPDATE ON %I
      FOR EACH ROW EXECUTE FUNCTION trigger_set_timestamp()', t);
  END LOOP;
END $$;
