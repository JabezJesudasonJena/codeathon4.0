const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const path = require('path');
const fs = require('fs').promises;

class DatabaseService {
  constructor() {
    this.dbPath = path.join(__dirname, '../data/edge.db');
    this.db = null;
  }

  async initialize() {
    try {
      // Ensure data directory exists
      const dataDir = path.dirname(this.dbPath);
      await fs.mkdir(dataDir, { recursive: true });

      // Open database connection
      this.db = await open({
        filename: this.dbPath,
        driver: sqlite3.Database
      });

      // Enable WAL mode for better concurrency
      await this.db.exec('PRAGMA journal_mode = WAL');
      await this.db.exec('PRAGMA synchronous = NORMAL');
      await this.db.exec('PRAGMA cache_size = 1000');
      await this.db.exec('PRAGMA foreign_keys = ON');

      // Create tables
      await this.createTables();

      // Create indexes
      await this.createIndexes();

      // Insert default data
      await this.insertDefaultData();

      console.log('Database initialized successfully');
      return this.db;
    } catch (error) {
      console.error('Failed to initialize database:', error);
      throw error;
    }
  }

  async createTables() {
    const tables = [
      // Users table
      `CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student',
        grade_level INTEGER,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME,
        is_active BOOLEAN DEFAULT 1,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME
      )`,

      // Lessons table
      `CREATE TABLE IF NOT EXISTS lessons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        content TEXT,
        content_type TEXT DEFAULT 'html',
        grade_level INTEGER NOT NULL,
        subject TEXT NOT NULL,
        duration_minutes INTEGER,
        difficulty_level TEXT DEFAULT 'beginner',
        prerequisites TEXT,
        learning_objectives TEXT,
        materials TEXT,
        teacher_id INTEGER,
        is_published BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (teacher_id) REFERENCES users(id)
      )`,

      // Quizzes table
      `CREATE TABLE IF NOT EXISTS quizzes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        lesson_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        questions TEXT NOT NULL,
        time_limit INTEGER,
        max_attempts INTEGER DEFAULT 3,
        passing_score INTEGER DEFAULT 70,
        is_active BOOLEAN DEFAULT 1,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
      )`,

      // User progress table
      `CREATE TABLE IF NOT EXISTS user_progress (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        lesson_id INTEGER NOT NULL,
        completed BOOLEAN DEFAULT 0,
        score INTEGER,
        time_spent INTEGER DEFAULT 0,
        progress_percentage INTEGER DEFAULT 0,
        last_accessed DATETIME DEFAULT CURRENT_TIMESTAMP,
        completion_date DATETIME,
        notes TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
        UNIQUE(user_id, lesson_id)
      )`,

      // Quiz attempts table
      `CREATE TABLE IF NOT EXISTS quiz_attempts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        quiz_id INTEGER NOT NULL,
        answers TEXT NOT NULL,
        score INTEGER NOT NULL,
        max_score INTEGER NOT NULL,
        time_taken INTEGER,
        completed BOOLEAN DEFAULT 1,
        attempt_number INTEGER DEFAULT 1,
        feedback TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
      )`,

      // Files/Materials table
      `CREATE TABLE IF NOT EXISTS files (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        filename TEXT NOT NULL,
        original_name TEXT NOT NULL,
        mime_type TEXT,
        file_size INTEGER,
        file_path TEXT NOT NULL,
        lesson_id INTEGER,
        uploaded_by INTEGER,
        is_public BOOLEAN DEFAULT 0,
        download_count INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE,
        FOREIGN KEY (uploaded_by) REFERENCES users(id)
      )`,

      // System settings table
      `CREATE TABLE IF NOT EXISTS system_settings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        key TEXT UNIQUE NOT NULL,
        value TEXT,
        description TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Analytics events table
      `CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        event_type TEXT NOT NULL,
        resource_type TEXT,
        resource_id INTEGER,
        session_id TEXT,
        metadata TEXT,
        ip_address TEXT,
        user_agent TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (user_id) REFERENCES users(id)
      )`,

      // Sync metadata table
      `CREATE TABLE IF NOT EXISTS sync_metadata (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        table_name TEXT NOT NULL,
        last_sync_time DATETIME,
        sync_direction TEXT,
        status TEXT,
        error_message TEXT,
        records_synced INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )`,

      // Sessions table for user sessions
      `CREATE TABLE IF NOT EXISTS user_sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        session_token TEXT UNIQUE NOT NULL,
        device_info TEXT,
        ip_address TEXT,
        expires_at DATETIME NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_accessed DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_active BOOLEAN DEFAULT 1,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )`,

      // Announcements table
      `CREATE TABLE IF NOT EXISTS announcements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        author_id INTEGER NOT NULL,
        target_grade_levels TEXT,
        is_urgent BOOLEAN DEFAULT 0,
        is_published BOOLEAN DEFAULT 0,
        published_at DATETIME,
        expires_at DATETIME,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        synced_to_cloud BOOLEAN DEFAULT 0,
        synced_at DATETIME,
        FOREIGN KEY (author_id) REFERENCES users(id)
      )`
    ];

    for (const tableSQL of tables) {
      await this.db.exec(tableSQL);
    }

    console.log('Database tables created successfully');
  }

  async createIndexes() {
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)',
      'CREATE INDEX IF NOT EXISTS idx_users_grade_level ON users(grade_level)',
      'CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at)',
      
      'CREATE INDEX IF NOT EXISTS idx_lessons_grade_level ON lessons(grade_level)',
      'CREATE INDEX IF NOT EXISTS idx_lessons_subject ON lessons(subject)',
      'CREATE INDEX IF NOT EXISTS idx_lessons_teacher_id ON lessons(teacher_id)',
      'CREATE INDEX IF NOT EXISTS idx_lessons_created_at ON lessons(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_lessons_published ON lessons(is_published)',
      
      'CREATE INDEX IF NOT EXISTS idx_quizzes_lesson_id ON quizzes(lesson_id)',
      'CREATE INDEX IF NOT EXISTS idx_quizzes_active ON quizzes(is_active)',
      
      'CREATE INDEX IF NOT EXISTS idx_progress_user_id ON user_progress(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_progress_lesson_id ON user_progress(lesson_id)',
      'CREATE INDEX IF NOT EXISTS idx_progress_completed ON user_progress(completed)',
      'CREATE INDEX IF NOT EXISTS idx_progress_last_accessed ON user_progress(last_accessed)',
      
      'CREATE INDEX IF NOT EXISTS idx_quiz_attempts_user_id ON quiz_attempts(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_quiz_attempts_quiz_id ON quiz_attempts(quiz_id)',
      'CREATE INDEX IF NOT EXISTS idx_quiz_attempts_created_at ON quiz_attempts(created_at)',
      
      'CREATE INDEX IF NOT EXISTS idx_files_lesson_id ON files(lesson_id)',
      'CREATE INDEX IF NOT EXISTS idx_files_uploaded_by ON files(uploaded_by)',
      'CREATE INDEX IF NOT EXISTS idx_files_public ON files(is_public)',
      
      'CREATE INDEX IF NOT EXISTS idx_analytics_user_id ON analytics_events(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_analytics_event_type ON analytics_events(event_type)',
      'CREATE INDEX IF NOT EXISTS idx_analytics_created_at ON analytics_events(created_at)',
      
      'CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON user_sessions(user_id)',
      'CREATE INDEX IF NOT EXISTS idx_sessions_token ON user_sessions(session_token)',
      'CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON user_sessions(expires_at)',
      'CREATE INDEX IF NOT EXISTS idx_sessions_active ON user_sessions(is_active)',
      
      'CREATE INDEX IF NOT EXISTS idx_sync_table_name ON sync_metadata(table_name)',
      'CREATE INDEX IF NOT EXISTS idx_sync_last_sync_time ON sync_metadata(last_sync_time)'
    ];

    for (const indexSQL of indexes) {
      await this.db.exec(indexSQL);
    }

    console.log('Database indexes created successfully');
  }

  async insertDefaultData() {
    try {
      // Check if default data already exists
      const existingAdmin = await this.db.get('SELECT id FROM users WHERE role = "admin" LIMIT 1');
      if (existingAdmin) {
        return; // Default data already exists
      }

      // Insert default admin user
      const bcrypt = require('bcrypt');
      const defaultPassword = 'admin123';
      const hashedPassword = await bcrypt.hash(defaultPassword, 10);

      await this.db.run(`
        INSERT INTO users (
          username, email, password_hash, first_name, last_name, role
        ) VALUES (?, ?, ?, ?, ?, ?)
      `, ['admin', 'admin@school.local', hashedPassword, 'System', 'Administrator', 'admin']);

      // Insert default teacher
      const teacherPassword = 'teacher123';
      const hashedTeacherPassword = await bcrypt.hash(teacherPassword, 10);

      await this.db.run(`
        INSERT INTO users (
          username, email, password_hash, first_name, last_name, role, grade_level
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `, ['teacher1', 'teacher@school.local', hashedTeacherPassword, 'Demo', 'Teacher', 'teacher', null]);

      // Insert default student
      const studentPassword = 'student123';
      const hashedStudentPassword = await bcrypt.hash(studentPassword, 10);

      await this.db.run(`
        INSERT INTO users (
          username, email, password_hash, first_name, last_name, role, grade_level
        ) VALUES (?, ?, ?, ?, ?, ?, ?)
      `, ['student1', 'student@school.local', hashedStudentPassword, 'Demo', 'Student', 'student', 5]);

      // Insert system settings
      const defaultSettings = [
        ['school_name', 'Local School', 'Name of the school'],
        ['wifi_ssid', 'EduPlatform-School', 'WiFi hotspot SSID'],
        ['wifi_password', 'education2024', 'WiFi hotspot password'],
        ['max_students_per_class', '30', 'Maximum students per class'],
        ['session_timeout', '3600', 'Session timeout in seconds'],
        ['sync_interval', '1800', 'Sync interval in seconds'],
        ['offline_mode', 'true', 'Enable offline mode'],
        ['debug_mode', 'false', 'Enable debug logging']
      ];

      for (const [key, value, description] of defaultSettings) {
        await this.db.run(`
          INSERT INTO system_settings (key, value, description)
          VALUES (?, ?, ?)
        `, [key, value, description]);
      }

      // Insert sample lesson
      await this.db.run(`
        INSERT INTO lessons (
          title, description, content, grade_level, subject, teacher_id
        ) VALUES (?, ?, ?, ?, ?, ?)
      `, [
        'Introduction to Mathematics',
        'Basic mathematical concepts and operations',
        '<h1>Welcome to Mathematics</h1><p>This lesson covers basic mathematical operations including addition, subtraction, multiplication, and division.</p>',
        5,
        'Mathematics',
        2 // teacher1 id
      ]);

      // Insert sample quiz
      const sampleQuestions = JSON.stringify([
        {
          id: 1,
          question: 'What is 2 + 2?',
          type: 'multiple_choice',
          options: ['3', '4', '5', '6'],
          correct_answer: 1,
          points: 10
        },
        {
          id: 2,
          question: 'What is 10 - 4?',
          type: 'multiple_choice',
          options: ['5', '6', '7', '8'],
          correct_answer: 1,
          points: 10
        }
      ]);

      await this.db.run(`
        INSERT INTO quizzes (
          lesson_id, title, description, questions, time_limit
        ) VALUES (?, ?, ?, ?, ?)
      `, [
        1, // lesson id
        'Basic Math Quiz',
        'Test your basic math skills',
        sampleQuestions,
        300 // 5 minutes
      ]);

      console.log('Default data inserted successfully');
      console.log('Default credentials:');
      console.log('- Admin: admin@school.local / admin123');
      console.log('- Teacher: teacher@school.local / teacher123');
      console.log('- Student: student@school.local / student123');

    } catch (error) {
      console.error('Failed to insert default data:', error);
    }
  }

  async getDatabase() {
    if (!this.db) {
      await this.initialize();
    }
    return this.db;
  }

  async close() {
    if (this.db) {
      await this.db.close();
      this.db = null;
    }
  }

  async vacuum() {
    try {
      await this.db.exec('VACUUM');
      console.log('Database vacuum completed');
    } catch (error) {
      console.error('Failed to vacuum database:', error);
    }
  }

  async backup(backupPath) {
    try {
      await this.db.backup(backupPath);
      console.log(`Database backed up to: ${backupPath}`);
      return { success: true, path: backupPath };
    } catch (error) {
      console.error('Database backup failed:', error);
      throw error;
    }
  }

  async getStats() {
    try {
      const stats = await this.db.all(`
        SELECT 
          (SELECT COUNT(*) FROM users WHERE role = 'student') as total_students,
          (SELECT COUNT(*) FROM users WHERE role = 'teacher') as total_teachers,
          (SELECT COUNT(*) FROM lessons) as total_lessons,
          (SELECT COUNT(*) FROM quizzes) as total_quizzes,
          (SELECT COUNT(*) FROM quiz_attempts) as total_quiz_attempts,
          (SELECT COUNT(*) FROM user_progress WHERE completed = 1) as completed_lessons,
          (SELECT COUNT(*) FROM analytics_events) as total_events
      `);

      return stats[0];
    } catch (error) {
      console.error('Failed to get database stats:', error);
      throw error;
    }
  }

  // Cleanup old data
  async cleanup(daysOld = 90) {
    try {
      const cutoffDate = new Date(Date.now() - (daysOld * 24 * 60 * 60 * 1000)).toISOString();
      
      // Remove old analytics events
      const result = await this.db.run(`
        DELETE FROM analytics_events 
        WHERE created_at < ? AND synced_to_cloud = 1
      `, [cutoffDate]);

      console.log(`Cleaned up ${result.changes} old analytics events`);
      
      // Remove expired sessions
      await this.db.run('DELETE FROM user_sessions WHERE expires_at < CURRENT_TIMESTAMP');
      
      return { success: true, cleaned_events: result.changes };
    } catch (error) {
      console.error('Database cleanup failed:', error);
      throw error;
    }
  }
}

module.exports = new DatabaseService();