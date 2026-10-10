import { runMigrations } from './migrate.js';
import pool, { query } from '../config/db.js';

const TABLES = [
  'schema_migrations','notifications','activity_log','test_results','rubric_scores',
  'ai_evaluations','teacher_reviews','status_history','uploaded_files','answer_drafts',
  'answers','submissions','test_cases','rubric_criteria','questions',
  'assessment_enrollments','assessments','students','users',
];
const TYPES = ['user_role','assessment_status','question_type','evaluation_status','notification_type','activity_type'];

async function reset() {
  console.log('[reset] Dropping all tables and types...');
  for (const t of TABLES) {
    await query(`DROP TABLE IF EXISTS ${t} CASCADE`);
  }
  for (const t of TYPES) {
    await query(`DROP TYPE IF EXISTS ${t} CASCADE`);
  }
  console.log('[reset] Running fresh migrations...');
  await runMigrations();
  console.log('[reset] Complete. Run `npm run seed` to populate demo data.');
  await pool.end();
}

reset().catch((err) => {
  console.error('[reset] Failed:', err);
  process.exit(1);
});
