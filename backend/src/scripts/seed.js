import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import pool, { one, tx } from '../config/db.js';
import { runMigrations } from './migrate.js';

const NOW = new Date();
const ago = (minutes) => new Date(NOW.getTime() - minutes * 60_000);
const ahead = (days) => new Date(NOW.getTime() + days * 86_400_000);
const HOUR = 60;
const DAY = 24 * HOUR;

function pwd(plain) {
  return bcrypt.hashSync(plain, 10);
}

async function seed() {
  await runMigrations();
  console.log('[seed] Inserting demo data...');

  await tx(async (db) => {
    /* ------------------ users ------------------ */
    await db.query("DELETE FROM notifications WHERE TRUE");
    await db.query("DELETE FROM status_history WHERE TRUE");
    await db.query("DELETE FROM activity_log WHERE TRUE");
    await db.query("DELETE FROM test_results WHERE TRUE");
    await db.query("DELETE FROM rubric_scores WHERE TRUE");
    await db.query("DELETE FROM ai_evaluations WHERE TRUE");
    await db.query("DELETE FROM teacher_reviews WHERE TRUE");
    await db.query("DELETE FROM bulk_pages WHERE TRUE");
    await db.query("DELETE FROM bulk_exceptions WHERE TRUE");
    await db.query("DELETE FROM bulk_job_files WHERE TRUE");
    await db.query("DELETE FROM bulk_jobs WHERE TRUE");
    await db.query("DELETE FROM uploaded_files WHERE TRUE");
    await db.query("DELETE FROM answer_drafts WHERE TRUE");
    await db.query("DELETE FROM answers WHERE TRUE");
    await db.query("DELETE FROM submissions WHERE TRUE");
    await db.query("DELETE FROM test_cases WHERE TRUE");
    await db.query("DELETE FROM rubric_criteria WHERE TRUE");
    await db.query("DELETE FROM questions WHERE TRUE");
    await db.query("DELETE FROM assessment_enrollments WHERE TRUE");
    await db.query("DELETE FROM assessments WHERE TRUE");
    await db.query("DELETE FROM students WHERE TRUE");
    await db.query("DELETE FROM users WHERE TRUE");

    const teacherId = uuidv4();
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, title, department)
       VALUES ($1, $2, $3, $4, 'teacher', $5, $6)`,
      [teacherId, 'Dr.P.P.Patil', 'pppatil@sgmail.com', pwd('demo1234'), 'Associate Professor', 'Computer Engineering']
    );
    const reviewerId = uuidv4();
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, title, department)
       VALUES ($1, 'Dr. Meera Kulkarni', 'meera.kulkarni@smarteval.edu', $2, 'teacher', 'Professor', 'Computer Engineering')`,
      [reviewerId, pwd('demo1234')]
    );
    const reviewer2Id = uuidv4();
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, title, department)
       VALUES ($1, 'Prof. Anil Deshpande', 'anil.deshpande@smarteval.edu', $2, 'teacher', 'Assistant Professor', 'Computer Engineering')`,
      [reviewer2Id, pwd('demo1234')]
    );

    // Non-teaching staff (bulk answer-sheet upload / processing) and the
    // institution admin. Staff can never approve marks or publish results —
    // that is enforced by the backend role guards, not by the seed.
    const staffId = uuidv4();
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, title, department)
       VALUES ($1, 'Sunil Kadam', 'sunil.kadam@smarteval.edu', $2, 'staff', 'Examination Clerk', 'Examination Cell')`,
      [staffId, pwd('demo1234')]
    );
    const adminId = uuidv4();
    await db.query(
      `INSERT INTO users (id, name, email, password_hash, role, title, department)
       VALUES ($1, 'Registrar Office', 'admin@smarteval.edu', $2, 'admin', 'System Administrator', 'Administration')`,
      [adminId, pwd('demo1234')]
    );

    /* ------------------ subjects (admin catalogue) ------------------ */
    await db.query('DELETE FROM subjects WHERE TRUE');
    for (const [name, code, dept] of [
      ['Database Management Systems', 'CS-301', 'Computer Engineering'],
      ['Operating Systems', 'CS-302', 'Computer Engineering'],
      ['Object Oriented Programming', 'CS-303', 'Computer Engineering'],
      ['Data Structures', 'CS-304', 'Computer Engineering'],
      ['Computer Networks', 'CS-305', 'Computer Engineering'],
      ['Software Engineering', 'CS-306', 'Computer Engineering'],
      ['Theory of Computation', 'CS-307', 'Computer Engineering'],
      ['Compiler Design', 'CS-308', 'Computer Engineering'],
    ]) {
      await db.query('INSERT INTO subjects (name, code, department) VALUES ($1, $2, $3)', [name, code, dept]);
    }

    const studentRecords = [
      { id: 'st1', name: 'Aarav Shah', roll: '220101', email: 'aarav.shah@smarteval.edu' },
      { id: 'st2', name: 'Priya Patil', roll: '220102', email: 'priya.patil@smarteval.edu' },
      { id: 'st3', name: 'Rohan Joshi', roll: '220103', email: 'rohan.joshi@smarteval.edu' },
      { id: 'st4', name: 'Rahul Patil', roll: '220104', email: 'rahul.patil@smarteval.edu' },
      { id: 'st5', name: 'Sneha Desai', roll: '220105', email: 'sneha.desai@smarteval.edu' },
      { id: 'st6', name: 'Aditya Deshmukh', roll: '220106', email: 'aditya.deshmukh@smarteval.edu' },
      { id: 'st7', name: 'Isha Mehta', roll: '220107', email: 'isha.mehta@smarteval.edu' },
      { id: 'st8', name: 'Karan Nair', roll: '220108', email: 'karan.nair@smarteval.edu' },
      { id: 'st9', name: 'Ananya Iyer', roll: '220109', email: 'ananya.iyer@smarteval.edu' },
      { id: 'st10', name: 'Vikram Rao', roll: '220110', email: 'vikram.rao@smarteval.edu' },
      { id: 'st11', name: 'Neha Gupta', roll: '220111', email: 'neha.gupta@smarteval.edu' },
      { id: 'st12', name: 'Omkar Pawar', roll: '220112', email: 'omkar.pawar@smarteval.edu' },
    ];
    const studentMap = {};
    const studentUserMap = {};
    for (const rec of studentRecords) {
      const userId = uuidv4();
      const division = ['st1', 'st2', 'st3', 'st4', 'st5', 'st6'].includes(rec.id) ? 'TE-A' : 'TE-B';
      await db.query(
        `INSERT INTO users (id, name, email, password_hash, role)
         VALUES ($1, $2, $3, $4, 'student')`,
        [userId, rec.name, rec.email, pwd('demo1234')]
      );
      const stu = await db.one(
        `INSERT INTO students (id, user_id, roll_no, program, division)
         VALUES ($1, $2, $3, 'B.E. Computer Engineering', $4)
         RETURNING id`,
        [uuidv4(), userId, rec.roll, division]
      );
      studentMap[rec.id] = stu.id;
      studentUserMap[rec.id] = userId;
    }

    /* ------------------ assessments ------------------ */
    const assessmentDefs = [
      { id: 'a1', title: 'DBMS Internal Assessment', subject: 'Database Management Systems',
        desc: 'Unit 3 & 4 — normalization, three-schema architecture and SQL commands.',
        duration: 60, marks: 25, status: 'Active', updatedAgo: 45, dueAgo: 2 * DAY, qCount: 3 },
      { id: 'a2', title: 'Operating Systems Quiz', subject: 'Operating Systems',
        desc: 'Process scheduling, deadlocks and memory management.',
        duration: 30, marks: 10, status: 'Completed', updatedAgo: 20 * HOUR, dueAgo: 5 * DAY, qCount: 2 },
      { id: 'a3', title: 'Java Programming Assessment', subject: 'Object Oriented Programming',
        desc: 'Core Java concepts with a hands-on programming task.',
        duration: 90, marks: 20, status: 'Active', updatedAgo: 3 * HOUR, dueAhead: 3, qCount: 3 },
      { id: 'a4', title: 'Data Structures Evaluation', subject: 'Data Structures',
        desc: 'Balanced trees, graph traversal and hashing.',
        duration: 60, marks: 30, status: 'Published', updatedAgo: 2 * DAY, dueAgo: 9 * DAY, qCount: 3 },
      { id: 'a5', title: 'Computer Networks Mid-Term', subject: 'Computer Networks',
        desc: 'OSI model, TCP/IP and routing algorithms.',
        duration: 90, marks: 40, status: 'Draft', updatedAgo: 6 * HOUR, dueAhead: 14, qCount: 5 },
      { id: 'a6', title: 'Software Engineering Case Study', subject: 'Software Engineering',
        desc: 'Requirement analysis and UML modelling for a delivery platform.',
        duration: 120, marks: 20, status: 'Processing', updatedAgo: 25, dueAgo: 3 * DAY, qCount: 1, mode: 'offline'
      },
      { id: 'a7', title: 'Theory of Computation Unit Test', subject: 'Theory of Computation',
        desc: 'Finite automata, regular expressions and pumping lemma.',
        duration: 45, marks: 20, status: 'Published', updatedAgo: 6 * DAY, dueAgo: 12 * DAY, qCount: 4 },
      { id: 'a8', title: 'Compiler Design Quiz', subject: 'Compiler Design',
        desc: 'Lexical analysis, parsing and syntax-directed translation.',
        duration: 30, marks: 10, status: 'Active', updatedAgo: DAY, dueAhead: 6, qCount: 2 },
    ];
    const assessmentIds = {};
    for (const d of assessmentDefs) {
      const due = d.dueAgo ? ago(d.dueAgo) : d.dueAhead ? ahead(d.dueAhead) : null;
      const id = uuidv4();
      assessmentIds[d.id] = id;
      await db.query(
        `INSERT INTO assessments (id, teacher_id, title, subject, description, duration_minutes, total_marks, status, mode, due_date, updated_at, start_time)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::assessment_status, $9, $10, $11, $12)`,
        [id, teacherId, d.title, d.subject, d.desc, d.duration, d.marks, d.status, d.mode ?? 'online', due, ago(d.updatedAgo), d.dueAhead ? ahead(d.dueAhead - 1) : ago(10 * DAY)]
      );
      for (const sid of Object.values(studentMap)) {
        await db.query(
          `INSERT INTO assessment_enrollments (assessment_id, student_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
          [id, sid]
        );
      }
    }

    /* ------------------ questions + rubric + test cases ------------------ */
    const q = {
      q1: { a: 'a1', n: 1, type: 'text', marks: 10, text: 'Explain normalization. Describe 1NF, 2NF and 3NF with suitable examples.',
        model: 'Normalization is the process of organising data in a relational database to minimise redundancy...',
        concepts: ['Normalization','Redundancy reduction','Update anomalies','Normal forms','Partial dependency','3NF explanation','Example decomposition'],
        keywords: ['functional dependency','atomic','partial dependency','transitive dependency','primary key','anomaly'],
        rubric: [['Definition of normalization',2],['Redundancy & anomalies',2],['1NF and 2NF explanation',3],['3NF explanation',2],['Worked example',1]] },
      q2: { a: 'a1', n: 2, type: 'handwritten', marks: 10, text: 'Draw and explain the three-schema architecture of a DBMS.',
        model: 'The three-schema architecture separates user applications from the physical database...',
        concepts: ['External level','Conceptual level','Internal level','Diagram','Logical vs physical data independence','Examples per level'],
        keywords: ['view','logical structure','physical storage','mapping','data independence'],
        rubric: [['Layer explanation',4],['Correct sequence',2],['Examples',2],['Diagram',2]] },
      q3: { a: 'a1', n: 3, type: 'text', marks: 5, text: 'Differentiate between DELETE, TRUNCATE and DROP commands in SQL.',
        model: 'DELETE is a DML command that removes selected rows...',
        concepts: ['DELETE with WHERE','TRUNCATE removes all rows','DROP removes structure','Rollback behaviour'],
        keywords: ['DML','DDL','rollback','WHERE','schema'],
        rubric: [['DELETE semantics',2],['TRUNCATE semantics',1],['DROP semantics',1],['Rollback behaviour',1]] },
      q4: { a: 'a3', n: 1, type: 'text', marks: 5, text: 'Explain the difference between an abstract class and an interface in Java. When would you choose one over the other?',
        model: 'An abstract class can hold state, constructors and both abstract and concrete methods...',
        concepts: ['Single vs multiple inheritance','State and constructors','Default methods','Design choice'],
        keywords: ['extends','implements','default method','contract'],
        rubric: [['Structural differences',3],['When to use which',2]] },
      q5: { a: 'a3', n: 2, type: 'handwritten', marks: 5, text: 'Draw a UML class diagram for a Library Management System showing Book, Member and Loan with their relationships.',
        model: 'Book (isbn, title, author), Member (memberId, name), Loan (loanDate, dueDate)...',
        concepts: ['Classes with attributes','Associations','Multiplicity'],
        keywords: ['class','association','multiplicity','1..*'],
        rubric: [['Classes and attributes',2],['Relationships & multiplicity',3]] },
      q6: { a: 'a3', n: 3, type: 'programming', marks: 10, text: 'Write a method isPalindrome(String s) that returns true if the string is a palindrome, ignoring case and non-alphanumeric characters.',
        model: 'Use two pointers from both ends...',
        concepts: ['Two-pointer approach','Case-insensitive comparison','Skips non-alphanumeric','Handles empty string','Null input handling'],
        keywords: ['Character.isLetterOrDigit','toLowerCase','two pointers'],
        rubric: [['Correctness (test cases)',6],['Approach & efficiency',2],['Edge cases',1],['Readability',1]],
        language: 'java',
        starter: 'public class Solution {\n    public static boolean isPalindrome(String s) {\n        // Write your solution here\n        return false;\n    }\n}\n',
        tests: [
          ['Mixed punctuation','"A man, a plan, a canal: Panama"','true',false],
          ['Not a palindrome','"race a car"','false',false],
          ['Empty string','""','true',false],
          ['Hidden case 1','hidden','hidden',true],
          ['Hidden case 2','hidden','hidden',true],
        ]},
      q7: { a: 'a2', n: 1, type: 'text', marks: 5, text: 'State and explain the four necessary conditions for a deadlock.',
        model: 'Mutual exclusion, hold and wait, no preemption and circular wait...',
        concepts: ['Mutual exclusion','Hold and wait','No preemption','Circular wait'],
        keywords: ['resource','process','wait-for graph'],
        rubric: [['All four conditions named',2],['Explanation of each',3]] },
      q8: { a: 'a2', n: 2, type: 'text', marks: 5, text: 'Compare FCFS and Round Robin CPU scheduling with respect to waiting time and response time.',
        model: 'FCFS is non-preemptive and suffers from the convoy effect...',
        concepts: ['Preemption','Convoy effect','Time quantum','Response time trade-off'],
        keywords: ['quantum','context switch','waiting time'],
        rubric: [['Correct comparison',3],['Trade-offs',2]] },
      q9: { a: 'a4', n: 1, type: 'text', marks: 10, text: 'Explain AVL tree rotations with an example of each imbalance case.',
        model: 'LL, RR, LR and RL imbalances are corrected with single right, single left, left-right and right-left rotations...',
        concepts: ['Balance factor','LL / RR rotations','LR / RL rotations','Worked example'],
        keywords: ['balance factor','rotation','height'],
        rubric: [['Balance factor',2],['Rotation cases',6],['Example',2]] },
      q10: { a: 'a6', n: 1, type: 'handwritten', marks: 20, text: 'Prepare a use-case diagram and short description for an online food delivery system.',
        model: 'Actors: Customer, Restaurant, Delivery Partner, Admin...',
        concepts: ['Actors identified','Core use cases','Include / extend','System boundary'],
        keywords: ['actor','use case','include','extend','boundary'],
        rubric: [['Actors',4],['Use cases',8],['Relationships',4],['Description',4]] },
      q11: { a: 'a4', n: 2, type: 'text', marks: 10, text: 'Compare BFS and DFS traversal and give one application of each.',
        model: 'BFS uses a queue and explores neighbours before deeper nodes...',
        concepts: ['Queue vs stack','Traversal order'],
        keywords: [],
        rubric: [['Traversal comparison',6],['Applications',4]] },
      q12: { a: 'a4', n: 3, type: 'handwritten', marks: 10, text: 'Explain collision resolution techniques in hashing.',
        model: 'Chaining and open addressing (linear probing, quadratic probing, double hashing)...',
        concepts: ['Chaining','Linear probing'],
        keywords: [],
        rubric: [['Chaining',4],['Linear probing',3],['Other techniques',3]] },
      q13: { a: 'a7', n: 1, type: 'text', marks: 5, text: 'Define regular expressions and explain any three operations with examples.',
        model: 'Regular expressions describe patterns in strings...',
        concepts: [], keywords: [],
        rubric: [['Definition',2],['Operations with examples',3]] },
      q14: { a: 'a7', n: 2, type: 'text', marks: 5, text: 'Explain the pumping lemma for regular languages.',
        model: 'The pumping lemma states that any sufficiently long string in a regular language can be pumped...',
        concepts: [], keywords: [],
        rubric: [['Statement',2],['Conditions',3]] },
      q15: { a: 'a7', n: 3, type: 'text', marks: 5, text: 'Differentiate between NFA and DFA.',
        model: 'NFA allows multiple transitions and ε-moves; DFA has exactly one transition per symbol per state...',
        concepts: [], keywords: [],
        rubric: [['Key differences',5]] },
      q16: { a: 'a7', n: 4, type: 'text', marks: 5, text: 'Construct a DFA that accepts strings over {0,1} ending with "01".',
        model: 'Three states: q0 (start/empty suffix), q1 (ends with 0), q2 (accept, ends with 01)...',
        concepts: [], keywords: [],
        rubric: [['States',2],['Transitions',2],['Accept conditions',1]] },
      q17: { a: 'a8', n: 1, type: 'text', marks: 5, text: 'Explain the phases of a compiler with a diagram.',
        model: 'Lexical analysis, syntax analysis, semantic analysis, IR generation, optimisation, code generation...',
        concepts: [], keywords: [],
        rubric: [['Phases named',3],['Explanation',2]] },
      q18: { a: 'a8', n: 2, type: 'text', marks: 5, text: 'What is a parse tree? Differentiate between top-down and bottom-up parsing.',
        model: 'A parse tree represents the syntactic structure of a string according to a grammar...',
        concepts: [], keywords: [],
        rubric: [['Parse tree definition',2],['Top-down vs bottom-up',3]] },
      q19: { a: 'a5', n: 1, type: 'text', marks: 8, text: 'Explain TCP connection establishment with the three-way handshake.',
        model: 'SYN, SYN-ACK, ACK...', concepts: [], keywords: [], rubric: [] },
      q20: { a: 'a5', n: 2, type: 'text', marks: 8, text: 'Compare IPv4 and IPv6 headers.',
        model: 'IPv4 has 20-byte base header with options; IPv6 has fixed 40-byte header...', concepts: [], keywords: [], rubric: [] },
      q21: { a: 'a5', n: 3, type: 'text', marks: 8, text: 'Explain distance-vector vs link-state routing protocols.',
        model: 'Distance vector (Bellman-Ford) advertises costs to neighbours...', concepts: [], keywords: [], rubric: [] },
      q22: { a: 'a5', n: 4, type: 'text', marks: 8, text: 'What is CRC? Compute the CRC for the message with the generator polynomial.',
        model: 'Cyclic Redundancy Check...', concepts: [], keywords: [], rubric: [] },
      q23: { a: 'a5', n: 5, type: 'text', marks: 8, text: 'Explain CSMA/CD with the backoff algorithm.',
        model: 'Carrier Sense Multiple Access with Collision Detection...', concepts: [], keywords: [], rubric: [] },
    };
    const qIds = {};
    for (const [key, def] of Object.entries(q)) {
      const id = uuidv4();
      qIds[key] = id;
      await db.query(
        `INSERT INTO questions (id, assessment_id, number, text, type, max_marks, model_answer, expected_concepts, keywords, language, starter_code)
         VALUES ($1, $2, $3, $4, $5::question_type, $6, $7, $8, $9, $10, $11)`,
        [id, assessmentIds[def.a], def.n, def.text, def.type, def.marks, def.model,
          `{${def.concepts.map(c => `"${c.replace(/"/g,'')}"`).join(',')}}`,
          `{${def.keywords.map(k => `"${k}"`).join(',')}}`,
          def.language ?? null, def.starter ?? null]
      );
      for (const [criteria, marks] of def.rubric) {
        await db.query(
          `INSERT INTO rubric_criteria (question_id, criteria, marks) VALUES ($1, $2, $3)`,
          [id, criteria, marks]
        );
      }
      for (const [label, input, expected, hidden] of (def.tests ?? [])) {
        await db.query(
          `INSERT INTO test_cases (question_id, label, input, expected_output, is_hidden) VALUES ($1, $2, $3, $4, $5)`,
          [id, label, input, expected, hidden]
        );
      }
    }

    /* ------------------ submissions & answers ------------------ */
    const subDefs = [
      // s1: DBMS Q1 Rahul st4 Needs Review
      { key: 's1', ass: 'a1', stu: 'st4', q: 'q1', ans: 'answer_text',
        value: `Normalization is a technique used in database design... By applying the normal forms step by step we get smaller tables like Student, Course and Enrollment which are easier to maintain.`,
        status: 'Needs Review', submitted: ago(95), ai: 8, conf: 0.86,
        matches: ['Normalization','Redundancy reduction','Normal forms','Update anomalies','Partial dependency'],
        missing: ['3NF explanation'],
        feedback: 'Good understanding of normalization, but the explanation of 3NF is incomplete.',
        rubric: [[2,2,'Clear and accurate definition.'],[2,2,'Names update, insert and delete anomalies.'],[3,3,'Correct, with a relevant composite-key example.'],[2,0.5,'Does not mention transitive dependency.'],[1,0.5,'Decomposition named but not illustrated.']] },
      // s2: DBMS Q2 Rohan st3 handwritten
      { key: 's2', ass: 'a1', stu: 'st3', q: 'q2', ans: 'handwritten',
        status: 'Needs Review', submitted: ago(3 * HOUR), ai: 6.5, conf: 0.74, ocr: 0.94,
        matches: ['External level','Conceptual level','Internal level','Diagram'],
        missing: ['Logical vs physical data independence','Examples per level'],
        feedback: 'All three levels are identified in the correct order...',
        rubric: [[4,3,'Accurate descriptions; mappings between levels are missing.'],[2,2,'External → conceptual → internal, correct.'],[2,0,'No examples of user views or storage structures.'],[2,1.5,'Clear stacking; mappings not labelled.']] },
      // s3: Java Q6 Aarav st1 programming
      { key: 's3', ass: 'a3', stu: 'st1', q: 'q6', ans: 'code',
        value: `public class Solution {\n    public static boolean isPalindrome(String s) {\n        int left = 0, right = s.length() - 1;\n        while (left < right) {\n            while (left < right && !Character.isLetterOrDigit(s.charAt(left))) left++;\n            while (left < right && !Character.isLetterOrDigit(s.charAt(right))) right--;\n            if (Character.toLowerCase(s.charAt(left)) != Character.toLowerCase(s.charAt(right))) return false;\n            left++; right--;\n        }\n        return true;\n    }\n}\n`,
        status: 'AI Evaluated', submitted: ago(5 * HOUR), ai: 9, conf: 0.93, lang: 'java',
        matches: ['Two-pointer approach','Case-insensitive comparison','Skips non-alphanumeric','Handles empty string'],
        missing: ['Null input handling'],
        feedback: 'Efficient O(n) two-pointer solution that passes every test case.',
        rubric: [[6,6,'5 of 5 test cases passed.'],[2,2,'O(n) time, O(1) space.'],[1,0.5,'Null input throws NullPointerException.'],[1,0.5,'Readable; inner loops could use a helper method.']],
        tests: [[0,true,3],[1,true,2],[2,true,1],[3,true,2],[4,true,2]] },
      // s4: DBMS Q1 Sneha st5 Published
      { key: 's4', ass: 'a1', stu: 'st5', q: 'q1', ans: 'answer_text',
        value: 'Normalization organises a database into well-structured tables to remove redundancy and avoid anomalies during insert, update and delete operations.\n\n1NF: values in each column are atomic and there are no repeating groups.\n2NF: the table is in 1NF and no non-key attribute depends on part of a composite key.\n3NF: the table is in 2NF and non-key attributes should not depend on other non-key attributes.\n\nFor example, an Orders table can be split into Customer, Product and OrderDetails tables.',
        status: 'Published', submitted: ago(2 * DAY + 4 * HOUR), ai: 8, final: 7.5, conf: 0.88,
        matches: ['Normalization','Redundancy reduction','Normal forms','Partial dependency','Example decomposition'],
        missing: ['3NF explanation'],
        feedback: 'Good understanding of normalization, but explanation of 3NF was incomplete.',
        rubric: [[2,2,'Accurate.'],[2,2,'Anomalies mentioned.'],[3,2.5,'2NF stated without an example.'],[2,0.5,'Transitive dependency not named.'],[1,1,'Orders decomposition is appropriate.']],
        reviewed_by: reviewerId, reviewComments: 'Reduced by 0.5: 2NF is stated without an example.' },
      // s5: DBMS Q2 Priya st2 Processing
      { key: 's5', ass: 'a1', stu: 'st2', q: 'q2', ans: 'handwritten',
        status: 'Processing', submitted: ago(2 * HOUR), ocr: 0.62 },
      // s6: DBMS Q1 Aditya st6 Needs Review
      { key: 's6', ass: 'a1', stu: 'st6', q: 'q1', ans: 'answer_text',
        value: 'Normalization means dividing tables into smaller tables. It is used to remove duplicate data.\n\n1NF - no duplicate rows.\n2NF - table should have primary key.\n3NF - all columns depend on primary key.\n\nNormalization makes the database fast.',
        status: 'Needs Review', submitted: ago(4 * HOUR), ai: 4.5, conf: 0.58,
        matches: ['Normalization','Redundancy reduction'],
        missing: ['Update anomalies','Partial dependency','3NF explanation','Example decomposition'],
        feedback: 'The purpose of normalization is identified, but the normal-form definitions are inaccurate...',
        rubric: [[2,1.5,'Partially correct.'],[2,1,'Redundancy mentioned; anomalies missing.'],[3,1,'Definitions are inaccurate.'],[2,1,'Vague; no transitive dependency.'],[1,0,'No example.']] },
      // s7: OS Q1 Isha st7 Published
      { key: 's7', ass: 'a2', stu: 'st7', q: 'q7', ans: 'answer_text',
        value: 'Mutual exclusion, hold and wait, no preemption and circular wait. All four must hold at the same time for a deadlock to occur…',
        status: 'Published', submitted: ago(5 * DAY), ai: 5, final: 5, conf: 0.95,
        matches: ['Mutual exclusion','Hold and wait','No preemption','Circular wait'], missing: [],
        feedback: 'Complete and precise.', rubric: [[2,2,'All four named.'],[3,3,'Each explained clearly.']],
        reviewed_by: reviewer2Id, reviewComments: '', acceptAI: true },
      // s8: DBMS Q2 Karan st8 Failed
      { key: 's8', ass: 'a1', stu: 'st8', q: 'q2', ans: 'handwritten',
        status: 'Failed', submitted: ago(6 * HOUR), ocr: 0.38 },
      // s9: DBMS Q3 Ananya st9 Submitted
      { key: 's9', ass: 'a1', stu: 'st9', q: 'q3', ans: 'answer_text',
        value: 'DELETE removes specific rows using a WHERE clause and can be rolled back since it is a DML command. TRUNCATE removes all rows at once…',
        status: 'Submitted', submitted: ago(30) },
      // s10: Java Q6 Vikram st10 Needs Review
      { key: 's10', ass: 'a3', stu: 'st10', q: 'q6', ans: 'code',
        value: `public class Solution {\n    public static boolean isPalindrome(String s) {\n        String clean = s.toLowerCase();\n        String reversed = new StringBuilder(clean).reverse().toString();\n        return clean.equals(reversed);\n    }\n}\n`,
        status: 'Needs Review', submitted: ago(110), ai: 7, conf: 0.71, lang: 'java',
        matches: ['Case-insensitive comparison','Handles empty string'],
        missing: ['Skips non-alphanumeric','Two-pointer approach'],
        feedback: 'The reverse-and-compare idea works for plain words but punctuation and spaces are not removed...',
        rubric: [[6,4,'3 of 5 test cases passed.'],[2,1.5,'Correct idea; O(n) extra space.'],[1,0.5,'Empty string handled; punctuation not.'],[1,1,'Concise and clear.']],
        tests: [[0,false,4],[1,true,2],[2,true,1],[3,false,3],[4,true,2]] },
      // s11: DBMS Q1 Neha st11 Approved
      { key: 's11', ass: 'a1', stu: 'st11', q: 'q1', ans: 'answer_text',
        value: 'Normalization is the systematic decomposition of relations based on functional dependencies to eliminate redundancy and anomalies…',
        status: 'Approved', submitted: ago(DAY), ai: 9, final: 9, conf: 0.91,
        matches: ['Normalization','Redundancy reduction','Update anomalies','Normal forms','Partial dependency','3NF explanation'],
        missing: ['Example decomposition'],
        feedback: 'Precise, well-structured answer covering all normal forms. Adding a worked decomposition would make it complete.',
        rubric: [[2,2,'Precise.'],[2,2,'Complete.'],[3,3,'Complete.'],[2,2,'Transitive dependency explained.'],[1,0,'No example.']],
        reviewed_by: reviewerId, reviewComments: '', acceptAI: true },
      // s12: Java Q4 Omkar st12 AI Evaluated
      { key: 's12', ass: 'a3', stu: 'st12', q: 'q4', ans: 'answer_text',
        value: 'An abstract class can have constructors and normal methods while an interface only has abstract methods. A class can implement many interfaces but extend only one abstract class.',
        status: 'AI Evaluated', submitted: ago(7 * HOUR), ai: 3.5, conf: 0.82,
        matches: ['Single vs multiple inheritance','State and constructors'],
        missing: ['Default methods','Design choice'],
        feedback: 'Core structural differences are right. The answer overlooks default methods (Java 8+) and does not say when to prefer each.',
        rubric: [[3,2.5,'Mostly correct; default methods missing.'],[2,1,'Not discussed.']] },
      // s13: DBMS Q2 Sneha st5 Published
      { key: 's13', ass: 'a1', stu: 'st5', q: 'q2', ans: 'handwritten',
        status: 'Published', submitted: ago(2 * DAY + 4 * HOUR), ai: 8, final: 8, conf: 0.84, ocr: 0.92,
        matches: ['External level','Conceptual level','Internal level','Diagram'],
        missing: ['Logical vs physical data independence'],
        feedback: 'Clear diagram and correct sequence of levels. Distinguish logical and physical data independence for full marks.',
        rubric: [[4,3,''],[2,2,''],[2,1,''],[2,2,'']],
        reviewed_by: reviewerId, reviewComments: '', acceptAI: true },
      // s14: DBMS Q3 Sneha st5 Published
      { key: 's14', ass: 'a1', stu: 'st5', q: 'q3', ans: 'answer_text',
        value: 'DELETE is DML and removes rows matching a condition; TRUNCATE is DDL and removes all rows; DROP deletes the table itself.',
        status: 'Published', submitted: ago(2 * DAY + 4 * HOUR), ai: 4, final: 4, conf: 0.9,
        matches: ['DELETE with WHERE','TRUNCATE removes all rows','DROP removes structure'],
        missing: ['Rollback behaviour'],
        feedback: 'Accurate comparison of all three commands. Rollback behaviour was not discussed.',
        rubric: [[2,2,''],[1,1,''],[1,1,''],[1,0,'Rollback not mentioned.']],
        reviewed_by: reviewerId, reviewComments: '', acceptAI: true },
    ];

    // Create a single submission per (assessment, student, attempt) then attach answers
    // Build per (ass, stu, attempt) grouping
    const groups = {};
    for (const s of subDefs) {
      const key = `${s.ass}__${s.stu}`;
      if (!groups[key]) groups[key] = { ass: s.ass, stu: s.stu, items: [] };
      groups[key].items.push(s);
    }

    const answerMap = {}; // key -> {submissionId, answerId}
    for (const g of Object.values(groups)) {
      const statusPriority = { Published: 7, Approved: 6, 'Needs Review': 5, 'AI Evaluated': 4, Processing: 3, Submitted: 2, Failed: 1 };
      const maxStatus = g.items.reduce((a, b) => (statusPriority[b.status] > statusPriority[a] ? b.status : a), 'Submitted');
      const maxSubmitted = g.items.reduce((a, b) => (b.submitted > a ? b.submitted : a), new Date(0));

      const submissionId = uuidv4();
      await db.query(
        `INSERT INTO submissions (id, assessment_id, student_id, attempt_number, status, submitted_at)
         VALUES ($1, $2, $3, 1, $4::evaluation_status, $5)`,
        [submissionId, assessmentIds[g.ass], studentMap[g.stu], maxStatus, maxSubmitted]
      );
      await db.query(
        `INSERT INTO status_history (submission_id, old_status, new_status, note) VALUES ($1, NULL, $2::evaluation_status, 'Seed submission')`,
        [submissionId, maxStatus]
      );

      for (const item of g.items) {
        const answerId = uuidv4();
        const ansArgs = {
          answer_text: item.ans === 'answer_text' ? item.value : null,
          code: item.ans === 'code' ? item.value : null,
          language: item.lang ?? null,
        };
        await db.query(
          `INSERT INTO answers (id, submission_id, question_id, answer_text, code, language)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [answerId, submissionId, qIds[item.q], ansArgs.answer_text, ansArgs.code, ansArgs.language]
        );
        answerMap[item.key] = { submissionId, answerId };

        // OCR meta for handwritten
        if (item.ans === 'handwritten' && item.ocr) {
          await db.query(
            `UPDATE answers SET ocr_confidence = $1, ocr_text = $2 WHERE id = $3`,
            [item.ocr, `Scanned page for assessment ${g.ass} question ${item.q}`, answerId]
          );
        }

        // AI evaluation
        if (item.ai !== undefined) {
          const qDef = q[item.q];
          const rubricCriteria = await db.many(
            `SELECT id, criteria, marks FROM rubric_criteria WHERE question_id = $1 ORDER BY created_at`,
            [qIds[item.q]]
          );
          const model = qDef.tests ? 'Judge0 test runner + code rubric scorer v1.1' : 'SBERT all-mpnet-base-v2 · rubric scorer v1.3';
          const aiEval = await db.one(
            `INSERT INTO ai_evaluations (answer_id, suggested_marks, max_marks, confidence, similarity, matched_concepts, missing_concepts, feedback, model, evaluated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`,
            [answerId, item.ai, qDef.marks, item.conf ?? 0, item.conf ?? 0,
              `{${(item.matches ?? []).map(c => `"${c.replace(/"/g,'')}"`).join(',')}}`,
              `{${(item.missing ?? []).map(c => `"${c.replace(/"/g,'')}"`).join(',')}}`,
              item.feedback ?? '',
              qDef.tests ? (item.ans === 'handwritten' ? `TrOCR-large-handwritten → ${model}` : model) : model,
              ago(Math.max(10, (item.submitted ? (NOW - item.submitted) / 60_000 : 60) - 5))]
          );
          // rubric scores
          for (let i = 0; i < (item.rubric ?? []).length; i++) {
            const r = item.rubric[i];
            const crit = rubricCriteria[i];
            if (crit) {
              await db.query(
                `INSERT INTO rubric_scores (ai_evaluation_id, criterion_id, criteria, max_marks, score, comment)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [aiEval.id, crit.id, crit.criteria, r[0], r[1], r[2] ?? '']
              );
            }
          }
          // test results
          for (let i = 0; i < (item.tests ?? []).length; i++) {
            const [idx, passed, ms] = item.tests[i];
            const tcs = await db.one(`SELECT id, is_hidden FROM test_cases WHERE question_id = $1 ORDER BY created_at LIMIT 1 OFFSET $2`, [qIds[item.q], idx]);
            if (tcs) {
              await db.query(
                `INSERT INTO test_results (ai_evaluation_id, test_case_id, label, passed, runtime_ms, is_hidden)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [aiEval.id, tcs.id, `Test ${idx + 1}`, passed, ms, Boolean(tcs.is_hidden)]
              );
            }
          }
        }

        // teacher review
        if (item.final !== undefined) {
          await db.query(
            `INSERT INTO teacher_reviews (answer_id, reviewer_id, final_marks, feedback, comments, accepted_ai, reviewed_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [answerId, item.reviewed_by ?? reviewerId, item.final, item.feedback ?? '',
              item.reviewComments ?? '', item.acceptAI ?? false,
              ago(Math.max(8 * HOUR, (NOW - item.submitted) / 60_000 - 2 * HOUR))]
          );
        }
      }
    }

    /* ------------------ drafts ------------------ */
    await db.query(
      `INSERT INTO answer_drafts (assessment_id, student_id, question_id, answer_text, saved_at)
       VALUES ($1, $2, $3, $4, NOW())`,
      [assessmentIds.a3, studentMap.st5, qIds.q4,
        'An abstract class can have constructors, instance variables and both abstract and concrete methods, but a class can extend only one abstract class. An interface defines a contract that a class implements; a class can implement multiple interfaces. Since Java 8, interfaces can also have default and static methods.']
    );

    /* ------------------ notifications ------------------ */
    const notifs = [
      [teacherId, 'teacher', '3 submissions require review', 'DBMS Internal Assessment · low-confidence AI scores', 'review', false, '/teacher/evaluations'],
      [teacherId, 'teacher', 'Bulk processing completed', 'Software Engineering Case Study · 48 answer sheets', 'success', false, '/teacher/bulk-processing'],
      [teacherId, 'teacher', 'OCR processing failed for 2 sheets', 'Class_AnswerSheets.pdf · pages 67 and 73', 'error', false, '/teacher/manual-review'],
      [teacherId, 'teacher', 'Assessment published', 'Data Structures Evaluation results are visible to 62 students', 'info', true, '/teacher/results'],
      [studentUserMap.st5, 'student', 'Result published', 'DBMS Internal Assessment · approved by Dr. Meera Kulkarni', 'success', false, '/student/results/a1'],
      [studentUserMap.st5, 'student', 'Java Programming Assessment due in 3 days', '1 of 3 answers saved as draft', 'review', false, '/student/assessment/a3'],
      [studentUserMap.st5, 'student', 'Submission received', 'Software Engineering Case Study is being evaluated', 'info', true, '/student/submissions'],
    ];
    for (const [uid, aud, title, desc, type, read, href] of notifs) {
      await db.query(
        `INSERT INTO notifications (user_id, audience, title, description, type, read, href)
         VALUES ($1, $2::user_role, $3, $4, $5::notification_type, $6, $7)`,
        [uid, aud, title, desc, type, read, href]
      );
    }

    /* ------------------ activity log ------------------ */
    const acts = [
      ['ai', 'AI evaluation completed', '18 answers · DBMS Internal Assessment, Q1', ago(20)],
      ['edit', 'Teacher modified evaluation', 'Sneha Desai · DBMS Q1 · 8 → 7.5', ago(55)],
      ['submission', 'Student submission received', 'Vikram Rao · Java Programming Assessment', ago(110)],
      ['ai', 'Bulk OCR finished', '48 sheets · Software Engineering Case Study', ago(80 + HOUR)],
      ['publish', 'Assessment published', 'Data Structures Evaluation · 62 students', ago(2 * DAY)],
    ];
    for (const [type, title, detail, at] of acts) {
      await db.query(
        `INSERT INTO activity_log (type, title, detail, created_by, created_at)
         VALUES ($1::activity_type, $2, $3, $4, $5)`,
        [type, title, detail, teacherId, at]
      );
    }

    console.log('[seed] Done. Demo accounts:');
    console.log('  Student login:  sneha.desai@smarteval.edu / demo1234');
    console.log('  Teacher login:  pppatil@sgmail.com / demo1234');
    console.log('  Staff login:    sunil.kadam@smarteval.edu / demo1234');
    console.log('  Admin login:    admin@smarteval.edu / demo1234');
    console.log('  All 12 student accounts use password "demo1234"');
  });
}

seed()
  .then(() => pool.end())
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  });
