const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// Get student progress for all lessons
router.get('/', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT sp.*, l.title as lesson_title, l.subject_id, s.name as subject_name
       FROM student_progress sp
       JOIN lessons l ON sp.lesson_id = l.id
       LEFT JOIN subjects s ON l.subject_id = s.id
       WHERE sp.student_id = $1
       ORDER BY sp.updated_at DESC`,
      [req.user.id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

// Update progress for a lesson
router.post('/lesson/:lessonId', authenticate, async (req, res, next) => {
  try {
    const { progressPercent, timeSpentSeconds, lastPosition, status } = req.body;

    const result = await db.query(
      `INSERT INTO student_progress (student_id, lesson_id, progress_percent, time_spent_seconds, last_position, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (student_id, lesson_id)
       DO UPDATE SET
         progress_percent = GREATEST(student_progress.progress_percent, EXCLUDED.progress_percent),
         time_spent_seconds = student_progress.time_spent_seconds + EXCLUDED.time_spent_seconds,
         last_position = EXCLUDED.last_position,
         status = EXCLUDED.status,
         completed_at = CASE WHEN EXCLUDED.status = 'completed' THEN NOW() ELSE student_progress.completed_at END,
         updated_at = NOW()
       RETURNING *`,
      [req.user.id, req.params.lessonId, progressPercent || 0, timeSpentSeconds || 0, lastPosition, status || 'in_progress']
    );

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// Get learning profile (adaptive learning)
router.get('/profile', authenticate, async (req, res, next) => {
  try {
    const profile = await db.query(
      'SELECT * FROM learning_profiles WHERE student_id = $1',
      [req.user.id]
    );

    const stats = await db.query(
      `SELECT
         COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_lessons,
         COUNT(*) as total_started,
         COALESCE(AVG(progress_percent), 0) as avg_progress,
         COALESCE(SUM(time_spent_seconds), 0) as total_time_spent
       FROM student_progress WHERE student_id = $1`,
      [req.user.id]
    );

    const quizStats = await db.query(
      `SELECT
         COUNT(*) as total_attempts,
         COALESCE(AVG(CASE WHEN total_points > 0 THEN (score::float / total_points) * 100 END), 0) as avg_score
       FROM quiz_attempts WHERE student_id = $1`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        profile: profile.rows[0] || null,
        stats: stats.rows[0],
        quizStats: quizStats.rows[0],
      },
    });
  } catch (err) {
    next(err);
  }
});

// Get recommended lessons based on adaptive profile
router.get('/recommendations', authenticate, async (req, res, next) => {
  try {
    const profile = await db.query(
      'SELECT * FROM learning_profiles WHERE student_id = $1',
      [req.user.id]
    );

    const level = profile.rows.length > 0 ? profile.rows[0].current_level : 1;

    const result = await db.query(
      `SELECT l.*, s.name as subject_name
       FROM lessons l
       LEFT JOIN subjects s ON l.subject_id = s.id
       WHERE l.is_published = true
         AND l.difficulty_level BETWEEN $1 AND $2
         AND l.id NOT IN (
           SELECT lesson_id FROM student_progress WHERE student_id = $3 AND status = 'completed'
         )
       ORDER BY l.difficulty_level, l.created_at DESC
       LIMIT 10`,
      [Math.max(1, level - 1), Math.min(5, level + 1), req.user.id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;