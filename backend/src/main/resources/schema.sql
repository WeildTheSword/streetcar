CREATE TABLE IF NOT EXISTS users (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    -- Unused: Supabase Auth keeps passwords. Only rows from before Supabase hold a BCrypt hash.
    password_hash VARCHAR(100),
    role VARCHAR(20) NOT NULL,
    display_name VARCHAR(120) NOT NULL
);

-- The role check is named and replaced on every start, so databases created
-- when only STUDENT and ADVISOR existed (PostgreSQL named that check
-- users_role_check) accept ALUMNI too. It is written = ANY (ARRAY[...]) and not IN (...)
-- because H2 2.4 turns an IN list of constants into a set that keeps the session that
-- added the constraint, so once the pool retires that connection (after about half an
-- hour) every insert fails with "Check constraint invalid: USERS_ROLE_CHECK". SCRUM-185.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role = ANY (ARRAY['STUDENT', 'ADVISOR', 'ALUMNI']));

-- The "sub" of the account's Supabase tokens. Null until the account has one, and
-- such an account keeps no password here, so the hash becomes optional.
ALTER TABLE users ADD COLUMN IF NOT EXISTS supabase_id UUID;
CREATE UNIQUE INDEX IF NOT EXISTS users_supabase_id_key ON users (supabase_id);
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;

-- The seeded alumni sign in with @tulane.edu, not @alumni.tulane.edu (SCRUM-181).
-- A database seeded before keeps their rows, so move each old address over,
-- unless someone already holds the new one. Safe to run on every start.
UPDATE users SET email = 'david.chen@tulane.edu' WHERE email = 'david.chen@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'david.chen@tulane.edu');
UPDATE users SET email = 'rachel.pham@tulane.edu' WHERE email = 'rachel.pham@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'rachel.pham@tulane.edu');
UPDATE users SET email = 'marcus.okafor@tulane.edu' WHERE email = 'marcus.okafor@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'marcus.okafor@tulane.edu');
UPDATE users SET email = 'anna.chen@tulane.edu' WHERE email = 'anna.chen@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'anna.chen@tulane.edu');
UPDATE users SET email = 'rahul.patel@tulane.edu' WHERE email = 'rahul.patel@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'rahul.patel@tulane.edu');
UPDATE users SET email = 'sarah.goldberg@tulane.edu' WHERE email = 'sarah.goldberg@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'sarah.goldberg@tulane.edu');
UPDATE users SET email = 'james.whitfield@tulane.edu' WHERE email = 'james.whitfield@alumni.tulane.edu'
    AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'james.whitfield@tulane.edu');

CREATE TABLE IF NOT EXISTS submissions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    gpa NUMERIC(3,2) NOT NULL CHECK (gpa BETWEEN 0 AND 4),
    completed_courses VARCHAR(2000) NOT NULL CHECK (TRIM(completed_courses) <> ''),
    major VARCHAR(120) NOT NULL CHECK (TRIM(major) <> ''),
    career_goal VARCHAR(200) NOT NULL CHECK (TRIM(career_goal) <> ''),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- A separate statement so databases created before this column get it too.
-- Nullable because those older rows have no owner to point at. Deleting an
-- account deletes its submissions, so the demo reset can remove sign-ups.
ALTER TABLE submissions ADD COLUMN IF NOT EXISTS user_id BIGINT REFERENCES users (id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS submissions_user_id_idx ON submissions (user_id);

CREATE TABLE IF NOT EXISTS courses (
    id INT PRIMARY KEY,
    code VARCHAR(20) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    description VARCHAR(1000) NOT NULL
);

-- The demo catalogue. Each row is inserted only if missing, so a restart keeps
-- what is already there. This form runs on both H2 and PostgreSQL.
INSERT INTO courses (id, code, title, description)
SELECT 1, 'CMPS 1500', 'Intro to Computer Science I',
    'Computational tools are a critical part of our everyday lives. Software is the driving force behind cutting-edge scientific discovery, blockbuster entertainment, and today''s fast-paced marketplace. This course is an introduction to techniques, ideas, and problem-solving approaches that are used to develop some of these tools. At a high level, we focus on developing "computational thinking", which is the practice of using abstraction to design and implement algorithms and software to solve problems that arise in many different areas of our daily lives, such as networks, social media, and scientific computing, to name just a few.'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE id = 1);
INSERT INTO courses (id, code, title, description)
SELECT 2, 'CMPS 2200', 'Intro to Algorithms',
    'This course is an introduction to the design and analysis of algorithms, and covers several basic algorithmic paradigms and their application to core computational problems in graph theory and optimization, as well as analysis of time and space complexity. The primary focus of the course will be on understanding the divide-and-conquer, greedy and dynamic programming paradigms for algorithm design as well as the problem areas to which they can be applied. Example application areas include graph theory, discrete optimization, numeric and scientific computing and machine learning. Topics usually include: asymptotic analysis and big-O notation; divide-and-conquer algorithms; recurrences and the master method; greedy algorithms; graph algorithms (Breadth-First Search, Depth-First Search, Connectivity and Shortest Paths); dynamic programming; linear programming; lower bounds and computational complexity.'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE id = 2);
INSERT INTO courses (id, code, title, description)
SELECT 3, 'MGSC 3010', 'Introduction to Business Analytics',
    'This course introduces students to using the computer as a business-modeling tool. The overarching goal is to teach students to use computers to analyze models and interpret data for integrated decision-making across multiple domains, including finance, marketing, accounting, strategy and operations. The course material consists of four modules. The first module concerns data modeling and builds on INFO 1010 by reviewing data modeling in Excel. The second module focuses on deterministic modeling, including decision-making under certainty, and the use of optimization models such as linear programming. This module also covers topics such as portfolio optimization, transportation and assignment, and introduces students to the concepts of problem formulation and sensitivity analysis. The third module focuses on spreadsheet automation, including concepts for programming in Excel. The fourth module covers probabilistic modeling.'
WHERE NOT EXISTS (SELECT 1 FROM courses WHERE id = 3);

-- One-to-one extensions of a users row, keyed by the same id. Deleting the
-- account deletes its profile.
CREATE TABLE IF NOT EXISTS student_profiles (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    class_year VARCHAR(20) NOT NULL
);

CREATE TABLE IF NOT EXISTS alumni_profiles (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    school VARCHAR(120) NOT NULL,
    grad_year INT NOT NULL,
    job_title VARCHAR(200) NOT NULL,
    city VARCHAR(120) NOT NULL
);

-- An advising session: one advisor account meets one student account.
CREATE TABLE IF NOT EXISTS appointments (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    advisor_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    student_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    starts_at TIMESTAMP WITH TIME ZONE NOT NULL,
    tags VARCHAR(500) NOT NULL
);
CREATE INDEX IF NOT EXISTS appointments_advisor_idx ON appointments (advisor_id, starts_at);
CREATE INDEX IF NOT EXISTS appointments_student_idx ON appointments (student_id);
-- The advisor's private wrap-up notes, and when they finished the session (SCRUM-215).
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS notes VARCHAR(4000);
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS ended_at TIMESTAMP WITH TIME ZONE;

-- A thread between a student account and an alumni account.
CREATE TABLE IF NOT EXISTS conversations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    alumnus_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    status VARCHAR(10) NOT NULL CHECK (status IN ('reply', 'sent', 'draft', 'warm')),
    snippet VARCHAR(500) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    unread BOOLEAN NOT NULL
);
CREATE INDEX IF NOT EXISTS conversations_student_idx ON conversations (student_id);
CREATE INDEX IF NOT EXISTS conversations_alumnus_idx ON conversations (alumnus_id);

-- When each account was created, for the advisor's activity log. Rows that
-- predate the column take the time it was added.
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP;

-- A job or internship a student has applied to, tracked through its stages.
CREATE TABLE IF NOT EXISTS applications (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    student_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    company VARCHAR(120) NOT NULL,
    role_title VARCHAR(160) NOT NULL,
    status VARCHAR(12) NOT NULL CHECK (status IN ('applied', 'interview', 'offer', 'rejected')),
    applied_on DATE NOT NULL,
    notes VARCHAR(500),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS applications_student_idx ON applications (student_id);

-- A student's resume: one-to-one with the account, keyed by the same id.
CREATE TABLE IF NOT EXISTS resumes (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    headline VARCHAR(200) NOT NULL,
    summary VARCHAR(2000) NOT NULL,
    experience VARCHAR(4000) NOT NULL,
    skills VARCHAR(1000) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- A student's resume read from a PDF: the sections as JSON text, never the PDF. One row per account.
-- VARCHAR rather than TEXT or CLOB so H2 and PostgreSQL treat it the same way.
CREATE TABLE IF NOT EXISTS student_resumes (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    data VARCHAR(100000) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- The whole Fall 2026 Tulane schedule, loaded from catalog/tulane-202630.json by
-- CatalogImporter the first time the app starts without it. Separate from the
-- small "courses" table the recommendations use.
CREATE TABLE IF NOT EXISTS catalog_courses (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    term VARCHAR(10) NOT NULL,
    code VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    credits NUMERIC(5,2),
    credits_text VARCHAR(20),
    description VARCHAR(4000),
    CONSTRAINT catalog_courses_term_code_key UNIQUE (term, code)
);

CREATE TABLE IF NOT EXISTS catalog_sections (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    course_id BIGINT NOT NULL REFERENCES catalog_courses (id) ON DELETE CASCADE,
    crn VARCHAR(10) NOT NULL,
    section VARCHAR(10),
    instructor VARCHAR(300),
    meeting VARCHAR(200),
    location VARCHAR(200)
);
-- RateMyProfessors figures for the section's primary instructor, null when unmatched.
ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS rmp_score NUMERIC(3,1);
ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS rmp_count INT;
ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS rmp_difficulty NUMERIC(3,1);
ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS rmp_would_take_again INT;
ALTER TABLE catalog_sections ADD COLUMN IF NOT EXISTS rmp_id BIGINT;
CREATE INDEX IF NOT EXISTS catalog_sections_course_id_idx ON catalog_sections (course_id);

-- The emails reserved for advisors. Signing up with one of these makes an
-- advisor account; any other email makes a student. Nobody picks the role. Add
-- a career-center email here (lower case) before that person signs up.
CREATE TABLE IF NOT EXISTS advisor_emails (
    email VARCHAR(320) PRIMARY KEY,
    added_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL
);
INSERT INTO advisor_emails (email)
SELECT 'bill.hudlow@tulane.edu'
WHERE NOT EXISTS (SELECT 1 FROM advisor_emails WHERE email = 'bill.hudlow@tulane.edu');

-- The courses and sections a student has hearted onto their schedule, oldest
-- first by id. entry_key is the section's crn when it has one, else the course
-- code, so a student holds a given section (or course) once. The rating_*
-- columns are the instructor's RateMyProfessors figures, null when unmatched.
CREATE TABLE IF NOT EXISTS saved_courses (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    entry_key VARCHAR(40) NOT NULL,
    code VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    credits NUMERIC(5,2),
    instructor VARCHAR(300),
    meeting VARCHAR(200),
    section VARCHAR(10),
    crn VARCHAR(20),
    rating_score NUMERIC(3,1),
    rating_count INT,
    rating_difficulty NUMERIC(3,1),
    rating_would_take_again INT,
    rating_url VARCHAR(300),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    CONSTRAINT saved_courses_user_entry_key UNIQUE (user_id, entry_key)
);

-- The role and the company a student is aiming for, one row per student. It is
-- also their onboarding career goal (SCRUM-173): onboarding sets the role, so
-- the company is null until the student picks one on My Path.
CREATE TABLE IF NOT EXISTS student_goals (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    target_role VARCHAR(200) NOT NULL,
    target_company VARCHAR(200),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
ALTER TABLE student_goals ALTER COLUMN target_company DROP NOT NULL;

-- What a student answered on the first onboarding step: their major, when they
-- expect to graduate and anything else they want weighed (null when left
-- blank). One row per student; typed answers that are not in the app's lists
-- are kept as typed. The work they want to end up in is their goal in
-- student_goals (SCRUM-173). career_goal held it before then and is no longer
-- written; it stays, always null, so the copy below can run on every start.
CREATE TABLE IF NOT EXISTS student_onboarding (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    major VARCHAR(120) NOT NULL,
    expected_graduation VARCHAR(120) NOT NULL,
    career_goal VARCHAR(120),
    focus VARCHAR(120),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);
ALTER TABLE student_onboarding ALTER COLUMN career_goal DROP NOT NULL;

-- A career goal saved on onboarding before SCRUM-173 becomes the student's goal,
-- unless they already have one: a goal they set on My Path wins. The answer is
-- mapped to a role as CareerGoals.roleFor maps it (typed answers kept as typed,
-- "Still exploring" names no role), then cleared, so this does nothing once run.
INSERT INTO student_goals (user_id, target_role, target_company, updated_at)
SELECT o.user_id,
       CASE LOWER(TRIM(o.career_goal))
           WHEN 'investment banking' THEN 'Investment Banker'
           WHEN 'private equity' THEN 'Private Equity Analyst'
           WHEN 'management consulting' THEN 'Management Consultant'
           WHEN 'product management' THEN 'Product Manager'
           WHEN 'software engineering' THEN 'Software Engineer'
           ELSE TRIM(o.career_goal)
       END,
       CAST(NULL AS VARCHAR(200)),
       o.updated_at
FROM student_onboarding o
WHERE o.career_goal IS NOT NULL
  AND TRIM(o.career_goal) <> ''
  AND LOWER(TRIM(o.career_goal)) <> 'still exploring'
  AND NOT EXISTS (SELECT 1 FROM student_goals g WHERE g.user_id = o.user_id);
UPDATE student_onboarding SET career_goal = NULL WHERE career_goal IS NOT NULL;

-- Courses a student has taken, read from their degree audit and confirmed by them.
-- Past courses are often not in the current catalogue, so there is no foreign key to it.
CREATE TABLE IF NOT EXISTS completed_courses (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    code VARCHAR(20) NOT NULL,
    title VARCHAR(200) NOT NULL,
    term VARCHAR(40) NOT NULL,
    grade VARCHAR(10),
    credits NUMERIC(4,2) NOT NULL,
    status VARCHAR(20) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS completed_courses_user_id_idx ON completed_courses (user_id);

-- The students whose in-progress courses have been put on their schedule once (SCRUM-203).
-- InProgressScheduleBackfill skips them, so a course they take off is not put back.
CREATE TABLE IF NOT EXISTS in_progress_synced (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    synced_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- When the student finished the fingerprint onboarding (SCRUM-190). Null until they
-- do. It is per account: before this it was one in-memory flag shared by every student.
-- A student who already saved their onboarding answers and confirmed courses before
-- this column existed counts as onboarded; any other student is sent through it.
ALTER TABLE users ADD COLUMN IF NOT EXISTS onboarded_at TIMESTAMP WITH TIME ZONE;
UPDATE users SET onboarded_at = CURRENT_TIMESTAMP
WHERE onboarded_at IS NULL
  AND role = 'STUDENT'
  AND EXISTS (SELECT 1 FROM student_onboarding o WHERE o.user_id = users.id)
  AND EXISTS (SELECT 1 FROM completed_courses c WHERE c.user_id = users.id);

-- The person each user made when they created their account: which drawing
-- from the street crowd, and the colours of its skin and clothes (#rrggbb,
-- null to leave that part white).
CREATE TABLE IF NOT EXISTS user_characters (
    user_id BIGINT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    peep_id INT NOT NULL,
    skin VARCHAR(7),
    clothes VARCHAR(7),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- What a student has said about the fixture's "this week" actions (SCRUM-192):
-- one row per action they ticked or unticked, keyed by the action's slug. With
-- no row the fixture's own done value stands.
CREATE TABLE IF NOT EXISTS student_action_done (
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    action_key VARCHAR(80) NOT NULL,
    done BOOLEAN NOT NULL,
    done_at TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (user_id, action_key)
);

-- The actions a student added to their own week (SCRUM-192), keyed in the API
-- as c-<id>; done_at is null until they tick it.
CREATE TABLE IF NOT EXISTS student_actions (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    detail VARCHAR(300),
    due VARCHAR(60),
    done_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL
);

-- Who has joined the huddle of an appointment under way (SCRUM-163): one row
-- per person in it, written on joining and deleted on leaving. Only the
-- appointment's advisor and student ever have a row. Deleting the appointment
-- or the account deletes the row too.
CREATE TABLE IF NOT EXISTS huddle_presence (
    appointment_id BIGINT NOT NULL REFERENCES appointments (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    joined_at TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (appointment_id, user_id)
);
CREATE INDEX IF NOT EXISTS huddle_presence_user_idx ON huddle_presence (user_id);

-- Live chat (SCRUM-196). A conversation has its people in chat_participants, so
-- it could hold more than two one day; today every one is one to one.
-- legacy_conversation_id is the "conversations" row it was made from, if any:
-- ChatBackfill copies each of those into chat on every start and uses it to
-- know which ones it has already copied. It is not a foreign key, so the
-- conversations table can lose a row without touching the chat.
CREATE TABLE IF NOT EXISTS chat_conversations (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL,
    legacy_conversation_id BIGINT
);
CREATE UNIQUE INDEX IF NOT EXISTS chat_conversations_legacy_key ON chat_conversations (legacy_conversation_id);
-- pair_key is "lowerUserId:higherUserId" and makes a pair's conversation unique
-- even when two requests open it at once. It is null for a conversation that is
-- not one to one, and for the extra rows of a pair that already had two; both
-- databases allow any number of nulls in a unique index. ChatBackfill fills it
-- in for rows from before it existed.
ALTER TABLE chat_conversations ADD COLUMN IF NOT EXISTS pair_key VARCHAR(41);
CREATE UNIQUE INDEX IF NOT EXISTS chat_conversations_pair_key ON chat_conversations (pair_key);

-- Who is in each conversation, and the newest message each of them has read
-- (null until they read one). Deleting the account removes them from it.
CREATE TABLE IF NOT EXISTS chat_participants (
    conversation_id BIGINT NOT NULL REFERENCES chat_conversations (id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    last_read_message_id BIGINT,
    PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS chat_participants_user_idx ON chat_participants (user_id);

CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    conversation_id BIGINT NOT NULL REFERENCES chat_conversations (id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    body VARCHAR(4000) NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE NOT NULL
);
CREATE INDEX IF NOT EXISTS chat_messages_conversation_idx ON chat_messages (conversation_id, id);
CREATE INDEX IF NOT EXISTS chat_messages_sender_idx ON chat_messages (sender_id);

-- What a student has on their mind before advising (SCRUM-201): up to six
-- concerns in the order they put them, shown on their dashboard and to the
-- advisor who opens their record. Saving replaces them all. A recording they
-- talk into is turned into a proposal here only after they review and save it;
-- neither the audio nor its transcript is ever stored.
CREATE TABLE IF NOT EXISTS student_concerns (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    position INT NOT NULL,
    title VARCHAR(60) NOT NULL,
    detail VARCHAR(300) NOT NULL
);
CREATE INDEX IF NOT EXISTS student_concerns_user_idx ON student_concerns (user_id, position);
