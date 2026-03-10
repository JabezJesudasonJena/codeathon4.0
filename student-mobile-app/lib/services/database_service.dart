import 'dart:async';
import 'dart:convert';
import 'package:sqflite/sqflite.dart';
import 'package:path/path.dart';

class DatabaseService {
  static final DatabaseService instance = DatabaseService._internal();
  factory DatabaseService() => instance;
  DatabaseService._internal();

  static Database? _database;

  Future<Database> get database async {
    if (_database != null) return _database!;
    _database = await _initDatabase();
    return _database!;
  }

  Future<Database> _initDatabase() async {
    final databasesPath = await getDatabasesPath();
    final path = join(databasesPath, 'eduplatform.db');

    return await openDatabase(
      path,
      version: 1,
      onCreate: _onCreate,
      onUpgrade: _onUpgrade,
    );
  }

  Future<void> initializeDatabase() async {
    await database;
  }

  Future<void> _onCreate(Database db, int version) async {
    // Users table
    await db.execute('''
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        grade_level INTEGER,
        avatar_url TEXT,
        learning_style TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    // Lessons table
    await db.execute('''
      CREATE TABLE lessons (
        id INTEGER PRIMARY KEY,
        server_id INTEGER,
        title TEXT NOT NULL,
        description TEXT,
        content TEXT,
        subject TEXT NOT NULL,
        grade_level INTEGER NOT NULL,
        difficulty TEXT NOT NULL,
        estimated_duration INTEGER,
        learning_objectives TEXT,
        prerequisites TEXT,
        resources TEXT,
        thumbnail_url TEXT,
        video_url TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        is_synced INTEGER DEFAULT 0
      )
    ''');

    // Quizzes table
    await db.execute('''
      CREATE TABLE quizzes (
        id INTEGER PRIMARY KEY,
        server_id INTEGER,
        lesson_id INTEGER,
        title TEXT NOT NULL,
        description TEXT,
        questions TEXT NOT NULL,
        time_limit INTEGER,
        passing_score INTEGER DEFAULT 70,
        max_attempts INTEGER DEFAULT 3,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        is_synced INTEGER DEFAULT 0,
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
      )
    ''');

    // User Progress table
    await db.execute('''
      CREATE TABLE user_progress (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        lesson_id INTEGER,
        status TEXT DEFAULT 'not_started',
        progress_percentage REAL DEFAULT 0,
        time_spent INTEGER DEFAULT 0,
        last_accessed TEXT,
        completed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        is_synced INTEGER DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (lesson_id) REFERENCES lessons (id) ON DELETE CASCADE
      )
    ''');

    // Quiz Attempts table
    await db.execute('''
      CREATE TABLE quiz_attempts (
        id INTEGER PRIMARY KEY,
        user_id INTEGER,
        quiz_id INTEGER,
        score REAL,
        answers TEXT,
        started_at TEXT,
        completed_at TEXT,
        time_taken INTEGER,
        attempt_number INTEGER DEFAULT 1,
        created_at TEXT NOT NULL,
        is_synced INTEGER DEFAULT 0,
        FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
        FOREIGN KEY (quiz_id) REFERENCES quizzes (id) ON DELETE CASCADE
      )
    ''');

    // Offline Content Queue table
    await db.execute('''
      CREATE TABLE offline_queue (
        id INTEGER PRIMARY KEY,
        action_type TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id INTEGER NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        retry_count INTEGER DEFAULT 0
      )
    ''');

    // Settings table
    await db.execute('''
      CREATE TABLE settings (
        id INTEGER PRIMARY KEY,
        key TEXT UNIQUE NOT NULL,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    ''');

    // Create indexes for better performance
    await db.execute('CREATE INDEX idx_lessons_subject ON lessons(subject)');
    await db.execute('CREATE INDEX idx_lessons_grade_level ON lessons(grade_level)');
    await db.execute('CREATE INDEX idx_user_progress_user_lesson ON user_progress(user_id, lesson_id)');
    await db.execute('CREATE INDEX idx_quiz_attempts_user_quiz ON quiz_attempts(user_id, quiz_id)');
  }

  Future<void> _onUpgrade(Database db, int oldVersion, int newVersion) async {
    // Handle database schema upgrades here
  }

  // User operations
  Future<int> insertUser(Map<String, dynamic> user) async {
    final db = await database;
    return await db.insert('users', user, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<Map<String, dynamic>?> getUser(int id) async {
    final db = await database;
    final List<Map<String, dynamic>> maps = await db.query(
      'users',
      where: 'id = ?',
      whereArgs: [id],
    );
    return maps.isNotEmpty ? maps.first : null;
  }

  // Lesson operations
  Future<int> insertLesson(Map<String, dynamic> lesson) async {
    final db = await database;
    return await db.insert('lessons', lesson, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<List<Map<String, dynamic>>> getLessons({
    String? subject,
    int? gradeLevel,
    String? searchTerm,
  }) async {
    final db = await database;
    String whereClause = '';
    List<dynamic> whereArgs = [];

    if (subject != null) {
      whereClause += 'subject = ?';
      whereArgs.add(subject);
    }

    if (gradeLevel != null) {
      if (whereClause.isNotEmpty) whereClause += ' AND ';
      whereClause += 'grade_level = ?';
      whereArgs.add(gradeLevel);
    }

    if (searchTerm != null && searchTerm.isNotEmpty) {
      if (whereClause.isNotEmpty) whereClause += ' AND ';
      whereClause += '(title LIKE ? OR description LIKE ?)';
      whereArgs.addAll(['%$searchTerm%', '%$searchTerm%']);
    }

    return await db.query(
      'lessons',
      where: whereClause.isPresent ? whereClause : null,
      whereArgs: whereArgs.isNotEmpty ? whereArgs : null,
      orderBy: 'created_at DESC',
    );
  }

  Future<Map<String, dynamic>?> getLesson(int id) async {
    final db = await database;
    final List<Map<String, dynamic>> maps = await db.query(
      'lessons',
      where: 'id = ?',
      whereArgs: [id],
    );
    return maps.isNotEmpty ? maps.first : null;
  }

  // Progress operations
  Future<int> insertOrUpdateProgress(Map<String, dynamic> progress) async {
    final db = await database;
    final existing = await db.query(
      'user_progress',
      where: 'user_id = ? AND lesson_id = ?',
      whereArgs: [progress['user_id'], progress['lesson_id']],
    );

    if (existing.isNotEmpty) {
      return await db.update(
        'user_progress',
        progress,
        where: 'user_id = ? AND lesson_id = ?',
        whereArgs: [progress['user_id'], progress['lesson_id']],
      );
    } else {
      return await db.insert('user_progress', progress);
    }
  }

  Future<Map<String, dynamic>?> getProgress(int userId, int lessonId) async {
    final db = await database;
    final List<Map<String, dynamic>> maps = await db.query(
      'user_progress',
      where: 'user_id = ? AND lesson_id = ?',
      whereArgs: [userId, lessonId],
    );
    return maps.isNotEmpty ? maps.first : null;
  }

  Future<List<Map<String, dynamic>>> getUserProgress(int userId) async {
    final db = await database;
    return await db.rawQuery('''
      SELECT up.*, l.title as lesson_title, l.subject, l.thumbnail_url
      FROM user_progress up
      JOIN lessons l ON up.lesson_id = l.id
      WHERE up.user_id = ?
      ORDER BY up.updated_at DESC
    ''', [userId]);
  }

  // Quiz operations
  Future<int> insertQuiz(Map<String, dynamic> quiz) async {
    final db = await database;
    return await db.insert('quizzes', quiz, conflictAlgorithm: ConflictAlgorithm.replace);
  }

  Future<List<Map<String, dynamic>>> getQuizzesForLesson(int lessonId) async {
    final db = await database;
    return await db.query(
      'quizzes',
      where: 'lesson_id = ?',
      whereArgs: [lessonId],
      orderBy: 'created_at ASC',
    );
  }

  Future<int> insertQuizAttempt(Map<String, dynamic> attempt) async {
    final db = await database;
    return await db.insert('quiz_attempts', attempt);
  }

  Future<List<Map<String, dynamic>>> getQuizAttempts(int userId, int quizId) async {
    final db = await database;
    return await db.query(
      'quiz_attempts',
      where: 'user_id = ? AND quiz_id = ?',
      whereArgs: [userId, quizId],
      orderBy: 'created_at DESC',
    );
  }

  // Offline queue operations
  Future<int> addToOfflineQueue(String actionType, String tableName, int recordId, Map<String, dynamic> data) async {
    final db = await database;
    return await db.insert('offline_queue', {
      'action_type': actionType,
      'table_name': tableName,
      'record_id': recordId,
      'data': jsonEncode(data),
      'created_at': DateTime.now().toIso8601String(),
    });
  }

  Future<List<Map<String, dynamic>>> getOfflineQueue() async {
    final db = await database;
    return await db.query('offline_queue', orderBy: 'created_at ASC');
  }

  Future<void> removeFromOfflineQueue(int queueId) async {
    final db = await database;
    await db.delete('offline_queue', where: 'id = ?', whereArgs: [queueId]);
  }

  // Settings operations
  Future<void> setSetting(String key, String value) async {
    final db = await database;
    await db.insert(
      'settings',
      {
        'key': key,
        'value': value,
        'updated_at': DateTime.now().toIso8601String(),
      },
      conflictAlgorithm: ConflictAlgorithm.replace,
    );
  }

  Future<String?> getSetting(String key) async {
    final db = await database;
    final List<Map<String, dynamic>> maps = await db.query(
      'settings',
      where: 'key = ?',
      whereArgs: [key],
    );
    return maps.isNotEmpty ? maps.first['value'] : null;
  }

  // Utility operations
  Future<void> clearAllData() async {
    final db = await database;
    await db.delete('users');
    await db.delete('lessons');
    await db.delete('quizzes');
    await db.delete('user_progress');
    await db.delete('quiz_attempts');
    await db.delete('offline_queue');
  }

  Future<void> close() async {
    final db = await database;
    await db.close();
  }
}

extension on String {
  bool get isPresent => isNotEmpty;
}