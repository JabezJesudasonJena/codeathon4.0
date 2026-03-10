const db = require('./index');
const logger = require('../utils/logger');

const migrations = [
  // Users table
  `CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('student', 'teacher', 'admin')),
    school_id UUID,
    grade VARCHAR(20),
    avatar_url TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
  )`,

  // Schools table
  `CREATE TABLE IF NOT EXISTS schools (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    location TEXT,
    edge_server_id VARCHAR(255),
    created_at TIMESTAMP DEFAULT NOW()
  )`,

  // Subjects table
  `CREATE TABLE IF NOT EXISTS subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(255) NOT NULL,
    grade VARCHAR(20),
    description TEXT,
    icon_url TEXT,
    created_at TIMESTAMP DEFAULT NOW()
  )`,

  // Lessons table
  `CREATE TABLE IF NOT EXISTS lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    subject_id UUID REFERENCES subjects(id),
    teacher_id UUID REFERENCES users(id),
    content_type VARCHAR(50) NOT NULL CHECK (content_type IN ('video', 'text', 'interactive', 'document')),
    content_url TEXT,
    content_text TEXT,
    thumbnail_url TEXT,
    duration_minutes INTEGER,
    difficulty_level INTEGER DEFAULT 1 CHECK (difficulty_level BETWEEN 1 AND 5),
    grade VARCHAR(20),
    file_size_bytes BIGINT,
    is_published BOOLEAN DEFAULT false,
    version INTEGER DEFAULT 1,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
  )`,

  // Quizzes table
  `CREATE TABLE IF NOT EXISTS quizzes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lesson_id UUID REFERENCES lessons(id),
    title VARCHAR(255) NOT NULL,
    description TEXT,
    teacher_id UUID REFERENCES users(id),
    time_limit_minutes INTEGER,
    passing_score INTEGER DEFAULT 60,
    is_published BOOLEAN DEFAULT false,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
  )`,

  // Quiz questions table
  `CREATE TABLE IF NOT EXISTS quiz_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quiz_id UUID REFERENCES quizzes(id) ON DELETE CASCADE,
    question_text TEXT NOT NULL,
    question_type VARCHAR(30) NOT NULL CHECK (question_type IN ('multiple_choice', 'true_false', 'short_answer')),
    options JSONB,
    correct_answer TEXT NOT NULL,
    points INTEGER DEFAULT 1,
    order_index INTEGER DEFAULT 0
  )`,

  // Student progress table
  `CREATE TABLE IF NOT EXISTS student_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES users(id),
    lesson_id UUID REFERENCES lessons(id),
    status VARCHAR(30) DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    progress_percent INTEGER DEFAULT 0,
    time_spent_seconds INTEGER DEFAULT 0,
    last_position TEXT,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(student_id, lesson_id)
  )`,

  // Quiz attempts table
  `CREATE TABLE IF NOT EXISTS quiz_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID REFERENCES users(id),
    quiz_id UUID REFERENCES quizzes(id),
    score INTEGER,
    total_points INTEGER,
    answers JSONB,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP,
    time_taken_seconds INTEGER
  )`,

  // Sync log table
  `CREATE TABLE IF NOT EXISTS sync_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    device_id VARCHAR(255) NOT NULL,
    user_id UUID REFERENCES users(id),
    sync_type VARCHAR(30) NOT NULL CHECK (sync_type IN ('upload', 'download', 'full')),
    entity_type VARCHAR(50) NOT NULL,
    entity_count INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'failed')),
    error_message TEXT,
    started_at TIMESTAMP DEFAULT NOW(),
    completed_at TIMESTAMP
  )`,

  // Adaptive learning profile
  `CREATE TABLE IF NOT EXISTS learning_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID UNIQUE REFERENCES users(id),
    current_level INTEGER DEFAULT 1,
    learning_speed FLOAT DEFAULT 1.0,
    preferred_content_type VARCHAR(50) DEFAULT 'video',
    strengths JSONB DEFAULT '[]',
    weaknesses JSONB DEFAULT '[]',
    updated_at TIMESTAMP DEFAULT NOW()
  )`,

  // Indexes
  `CREATE INDEX IF NOT EXISTS idx_lessons_subject ON lessons(subject_id)`,
  `CREATE INDEX IF NOT EXISTS idx_lessons_teacher ON lessons(teacher_id)`,
  `CREATE INDEX IF NOT EXISTS idx_progress_student ON student_progress(student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_quiz_attempts_student ON quiz_attempts(student_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sync_log_device ON sync_log(device_id)`,
];

async function migrate() {
  logger.info('Running database migrations...');
  for (const sql of migrations) {
    try {
      await db.query(sql);
    } catch (err) {
      logger.error(`Migration failed: ${err.message}`);
      throw err;
    }
  }
  logger.info('Database migrations completed successfully');
}

if (require.main === module) {
  migrate()
    .then(() => process.exit(0))
    .catch(() => process.exit(1));
}

module.exports = { migrate };