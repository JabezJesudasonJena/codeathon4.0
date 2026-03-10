const express = require('express');
const multer = require('multer');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// File upload config
const storage = multer.diskStorage({
  destination: 'uploads/lessons/',
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${uuidv4()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
  fileFilter: (req, file, cb) => {
    const allowed = ['.mp4', '.webm', '.pdf', '.doc', '.docx', '.pptx', '.html'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  },
});

// Get all published lessons (students) or all lessons (teachers)
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { subject, grade, difficulty, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const params = [];
    const conditions = [];

    if (req.user.role === 'student') {
      conditions.push('l.is_published = true');
    }
    if (subject) {
      params.push(subject);
      conditions.push(`l.subject_id = $${params.length}`);
    }
    if (grade) {
      params.push(grade);
      conditions.push(`l.grade = $${params.length}`);
    }
    if (difficulty) {
      params.push(parseInt(difficulty, 10));
      conditions.push(`l.difficulty_level = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    params.push(parseInt(limit, 10));
    params.push(offset);

    const result = await db.query(
      `SELECT l.*, s.name as subject_name, u.full_name as teacher_name
       FROM lessons l
       LEFT JOIN subjects s ON l.subject_id = s.id
       LEFT JOIN users u ON l.teacher_id = u.id
       ${where}
       ORDER BY l.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const countResult = await db.query(
      `SELECT COUNT(*) FROM lessons l ${where}`,
      params.slice(0, -2)
    );

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total: parseInt(countResult.rows[0].count, 10),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Get single lesson
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT l.*, s.name as subject_name, u.full_name as teacher_name
       FROM lessons l
       LEFT JOIN subjects s ON l.subject_id = s.id
       LEFT JOIN users u ON l.teacher_id = u.id
       WHERE l.id = $1`,
      [req.params.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Lesson not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Create lesson (teachers only)
router.post('/', authenticate, authorize('teacher', 'admin'), upload.single('content'), async (req, res, next) => {
  try {
    const { title, description, subjectId, contentType, contentText, durationMinutes, difficultyLevel, grade } = req.body;

    const contentUrl = req.file ? `/uploads/lessons/${req.file.filename}` : null;
    const fileSize = req.file ? req.file.size : null;

    const result = await db.query(
      `INSERT INTO lessons (title, description, subject_id, teacher_id, content_type, content_url, content_text, duration_minutes, difficulty_level, grade, file_size_bytes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING *`,
      [title, description, subjectId, req.user.id, contentType, contentUrl, contentText, durationMinutes, difficultyLevel || 1, grade, fileSize]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Update lesson
router.put('/:id', authenticate, authorize('teacher', 'admin'), async (req, res, next) => {
  try {
    const { title, description, difficultyLevel, isPublished } = req.body;

    const result = await db.query(
      `UPDATE lessons
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           difficulty_level = COALESCE($3, difficulty_level),
           is_published = COALESCE($4, is_published),
           updated_at = NOW(),
           version = version + 1
       WHERE id = $5 AND teacher_id = $6
       RETURNING *`,
      [title, description, difficultyLevel, isPublished, req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Lesson not found or unauthorized' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Delete lesson
router.delete('/:id', authenticate, authorize('teacher', 'admin'), async (req, res, next) => {
  try {
    const result = await db.query(
      'DELETE FROM lessons WHERE id = $1 AND teacher_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Lesson not found or unauthorized' });
    }

    res.json({ success: true, message: 'Lesson deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;