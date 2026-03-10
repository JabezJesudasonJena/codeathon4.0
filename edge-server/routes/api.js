const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'edge-server-secret';

// Database connection
let db;

function initDB() {
  if (!db) {
    db = new sqlite3.Database(path.join(__dirname, '../data/edge.db'));
  }
  return db;
}

// Auth middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    req.user = user;
    next();
  });
};

// File upload configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(__dirname, '../cache/uploads');
    fs.mkdir(uploadPath, { recursive: true }).then(() => {
      cb(null, uploadPath);
    });
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

// Authentication routes
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const database = initDB();
    
    database.get(
      'SELECT * FROM users WHERE email = ?',
      [email],
      async (err, user) => {
        if (err) {
          return res.status(500).json({ error: 'Database error' });
        }
        
        if (!user) {
          return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValidPassword = await bcrypt.compare(password, user.password_hash);
        
        if (!isValidPassword) {
          return res.status(401).json({ error: 'Invalid credentials' });
        }

        const token = jwt.sign(
          { 
            id: user.id, 
            email: user.email, 
            role: user.role 
          },
          JWT_SECRET,
          { expiresIn: '24h' }
        );

        res.json({
          token,
          user: {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            gradeLevel: user.grade_level
          }
        });
      }
    );
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/auth/me', authenticateToken, (req, res) => {
  const database = initDB();
  
  database.get(
    'SELECT id, email, name, role, grade_level FROM users WHERE id = ?',
    [req.user.id],
    (err, user) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          gradeLevel: user.grade_level
        }
      });
    }
  );
});

// Lessons routes
router.get('/lessons', authenticateToken, (req, res) => {
  const database = initDB();
  const { subject, gradeLevel, search } = req.query;
  
  let query = 'SELECT * FROM lessons WHERE 1=1';
  const params = [];
  
  if (subject) {
    query += ' AND subject = ?';
    params.push(subject);
  }
  
  if (gradeLevel) {
    query += ' AND grade_level = ?';
    params.push(parseInt(gradeLevel));
  }
  
  if (search) {
    query += ' AND (title LIKE ? OR description LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  
  query += ' ORDER BY created_at DESC';
  
  database.all(query, params, (err, lessons) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    
    res.json({
      lessons: lessons.map(lesson => ({
        id: lesson.id,
        title: lesson.title,
        description: lesson.description,
        content: lesson.content,
        subject: lesson.subject,
        gradeLevel: lesson.grade_level,
        difficulty: lesson.difficulty,
        estimatedDuration: lesson.estimated_duration,
        resources: lesson.resources,
        thumbnailUrl: lesson.thumbnail_path ? `/content/uploads/${path.basename(lesson.thumbnail_path)}` : null,
        createdAt: lesson.created_at,
        updatedAt: lesson.updated_at
      }))
    });
  });
});

router.get('/lessons/:id', authenticateToken, (req, res) => {
  const database = initDB();
  const lessonId = req.params.id;
  
  database.get(
    'SELECT * FROM lessons WHERE id = ?',
    [lessonId],
    (err, lesson) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      if (!lesson) {
        return res.status(404).json({ error: 'Lesson not found' });
      }
      
      res.json({
        lesson: {
          id: lesson.id,
          title: lesson.title,
          description: lesson.description,
          content: lesson.content,
          subject: lesson.subject,
          gradeLevel: lesson.grade_level,
          difficulty: lesson.difficulty,
          estimatedDuration: lesson.estimated_duration,
          resources: lesson.resources,
          thumbnailUrl: lesson.thumbnail_path ? `/content/uploads/${path.basename(lesson.thumbnail_path)}` : null,
          createdAt: lesson.created_at,
          updatedAt: lesson.updated_at
        }
      });
    }
  );
});

// Quizzes routes
router.get('/quizzes/lesson/:lessonId', authenticateToken, (req, res) => {
  const database = initDB();
  const lessonId = req.params.lessonId;
  
  database.all(
    'SELECT * FROM quizzes WHERE lesson_id = ? ORDER BY created_at ASC',
    [lessonId],
    (err, quizzes) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      res.json({
        quizzes: quizzes.map(quiz => ({
          id: quiz.id,
          title: quiz.title,
          description: quiz.description,
          questions: quiz.questions,
          timeLimit: quiz.time_limit,
          passingScore: quiz.passing_score,
          maxAttempts: quiz.max_attempts,
          createdAt: quiz.created_at
        }))
      });
    }
  );
});

router.post('/quizzes/:quizId/attempts', authenticateToken, (req, res) => {
  const database = initDB();
  const { quizId } = req.params;
  const { score, answers, timeTaken, startedAt } = req.body;
  
  // Get current attempt number
  database.get(
    'SELECT COUNT(*) as count FROM quiz_attempts WHERE user_id = ? AND quiz_id = ?',
    [req.user.id, quizId],
    (err, result) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      const attemptNumber = result.count + 1;
      
      database.run(
        `INSERT INTO quiz_attempts 
         (user_id, quiz_id, score, answers, started_at, completed_at, time_taken, attempt_number) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          req.user.id,
          quizId,
          score,
          JSON.stringify(answers),
          startedAt,
          new Date().toISOString(),
          timeTaken,
          attemptNumber
        ],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Database error' });
          }
          
          res.json({
            attemptId: this.lastID,
            score,
            attemptNumber,
            message: 'Quiz attempt recorded successfully'
          });
        }
      );
    }
  );
});

// Progress routes
router.get('/progress/user', authenticateToken, (req, res) => {
  const database = initDB();
  
  database.all(
    `SELECT up.*, l.title as lesson_title, l.subject 
     FROM user_progress up 
     JOIN lessons l ON up.lesson_id = l.id 
     WHERE up.user_id = ? 
     ORDER BY up.updated_at DESC`,
    [req.user.id],
    (err, progress) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      res.json({
        progress: progress.map(p => ({
          lessonId: p.lesson_id,
          lessonTitle: p.lesson_title,
          subject: p.subject,
          status: p.status,
          progressPercentage: p.progress_percentage,
          timeSpent: p.time_spent,
          lastAccessed: p.last_accessed,
          completedAt: p.completed_at
        }))
      });
    }
  );
});

router.put('/progress/lesson/:lessonId', authenticateToken, (req, res) => {
  const database = initDB();
  const { lessonId } = req.params;
  const { status, progressPercentage, timeSpent } = req.body;
  
  const now = new Date().toISOString();
  const completedAt = status === 'completed' ? now : null;
  
  database.run(
    `INSERT OR REPLACE INTO user_progress 
     (user_id, lesson_id, status, progress_percentage, time_spent, last_accessed, completed_at, updated_at) 
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      lessonId,
      status,
      progressPercentage,
      timeSpent,
      now,
      completedAt,
      now
    ],
    function(err) {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      res.json({
        message: 'Progress updated successfully',
        progressId: this.lastID
      });
    }
  );
});

// Content upload route
router.post('/content/upload', authenticateToken, upload.single('file'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  
  res.json({
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
    path: `/content/uploads/${req.file.filename}`
  });
});

// Sync routes
router.post('/sync/content', authenticateToken, (req, res) => {
  // This would typically be called by the cloud server to push content
  try {
    const { lessons, quizzes } = req.body;
    const database = initDB();
    
    let synced = 0;
    
    // Insert/update lessons
    if (lessons && Array.isArray(lessons)) {
      lessons.forEach(lesson => {
        database.run(
          `INSERT OR REPLACE INTO lessons 
           (cloud_id, title, description, content, subject, grade_level, difficulty, estimated_duration, resources, last_synced) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            lesson.id,
            lesson.title,
            lesson.description,
            lesson.content,
            lesson.subject,
            lesson.gradeLevel,
            lesson.difficulty,
            lesson.estimatedDuration,
            lesson.resources,
            new Date().toISOString()
          ]
        );
        synced++;
      });
    }
    
    // Insert/update quizzes
    if (quizzes && Array.isArray(quizzes)) {
      quizzes.forEach(quiz => {
        database.run(
          `INSERT OR REPLACE INTO quizzes 
           (cloud_id, lesson_id, title, description, questions, time_limit, passing_score, max_attempts, last_synced) 
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            quiz.id,
            quiz.lessonId,
            quiz.title,
            quiz.description,
            JSON.stringify(quiz.questions),
            quiz.timeLimit,
            quiz.passingScore,
            quiz.maxAttempts,
            new Date().toISOString()
          ]
        );
        synced++;
      });
    }
    
    res.json({
      message: 'Content synced successfully',
      itemsSynced: synced
    });
  } catch (error) {
    console.error('Sync error:', error);
    res.status(500).json({ error: 'Sync failed' });
  }
});

router.get('/sync/status', authenticateToken, (req, res) => {
  const database = initDB();
  
  database.all(
    'SELECT * FROM sync_log ORDER BY created_at DESC LIMIT 10',
    [],
    (err, logs) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      
      res.json({
        syncLogs: logs,
        lastSync: logs.length > 0 ? logs[0].created_at : null
      });
    }
  );
});

module.exports = router;