const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Teacher: Get class overview analytics
router.get('/class', authenticate, authorize('teacher', 'admin'), async (req, res, next) => {
  try {
    // Students taught by this teacher
    const students = await db.query(
      `SELECT DISTINCT sp.student_id, u.full_name, u.grade,
              COUNT(CASE WHEN sp.status = 'completed' THEN 1 END) as completed,
              COUNT(sp.id) as total_started,
              COALESCE(AVG(sp.progress_percent), 0) as avg_progress
       FROM student_progress sp
       JOIN lessons l ON sp.lesson_id = l.id
       JOIN users u ON sp.student_id = u.id
       WHERE l.teacher_id = $1
       GROUP BY sp.student_id, u.full_name, u.grade
       ORDER BY avg_progress DESC`,
      [req.user.id]
    );

    // Lesson performance
    const lessonStats = await db.query(
      `SELECT l.id, l.title,
              COUNT(sp.id) as total_students,
              COUNT(CASE WHEN sp.status = 'completed' THEN 1 END) as completions,
              COALESCE(AVG(sp.progress_percent), 0) as avg_progress,
              COALESCE(AVG(sp.time_spent_seconds), 0) as avg_time_spent
       FROM lessons l
       LEFT JOIN student_progress sp ON l.id = sp.lesson_id
       WHERE l.teacher_id = $1
       GROUP BY l.id, l.title
       ORDER BY l.created_at DESC`,
      [req.user.id]
    );

    // Quiz performance
    const quizStats = await db.query(
      `SELECT q.id, q.title,
              COUNT(qa.id) as total_attempts,
              COALESCE(AVG(CASE WHEN qa.total_points > 0 THEN (qa.score::float / qa.total_points) * 100 END), 0) as avg_score
       FROM quizzes q
       LEFT JOIN quiz_attempts qa ON q.id = qa.quiz_id
       WHERE q.teacher_id = $1
       GROUP BY q.id, q.title`,
      [req.user.id]
    );

    res.json({
      success: true,
      data: {
        students: students.rows,
        lessonStats: lessonStats.rows,
        quizStats: quizStats.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Teacher: Get students needing support
router.get('/at-risk', authenticate, authorize('teacher', 'admin'), async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.full_name, u.grade,
              COALESCE(AVG(sp.progress_percent), 0) as avg_progress,
              COALESCE(AVG(CASE WHEN qa.total_points > 0 THEN (qa.score::float / qa.total_points) * 100 END), 0) as avg_quiz_score,
              lp.current_level, lp.learning_speed
       FROM users u
       LEFT JOIN student_progress sp ON u.id = sp.student_id
       LEFT JOIN quiz_attempts qa ON u.id = qa.student_id
       LEFT JOIN learning_profiles lp ON u.id = lp.student_id
       JOIN lessons l ON sp.lesson_id = l.id AND l.teacher_id = $1
       WHERE u.role = 'student'
       GROUP BY u.id, u.full_name, u.grade, lp.current_level, lp.learning_speed
       HAVING COALESCE(AVG(sp.progress_percent), 0) < 40
          OR COALESCE(AVG(CASE WHEN qa.total_points > 0 THEN (qa.score::float / qa.total_points) * 100 END), 0) < 40
       ORDER BY avg_progress ASC`,
      [req.user.id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

// Admin: System-wide dashboard
router.get('/system', authenticate, authorize('admin'), async (req, res, next) => {
  try {
    const userCounts = await db.query(
      `SELECT role, COUNT(*) as count FROM users GROUP BY role`
    );

    const contentStats = await db.query(
      `SELECT
         (SELECT COUNT(*) FROM lessons WHERE is_published = true) as published_lessons,
         (SELECT COUNT(*) FROM quizzes WHERE is_published = true) as published_quizzes,
         (SELECT COUNT(*) FROM subjects) as total_subjects`
    );

    const activityStats = await db.query(
      `SELECT
         DATE(sp.updated_at) as date,
         COUNT(DISTINCT sp.student_id) as active_students,
         COUNT(sp.id) as progress_updates
       FROM student_progress sp
       WHERE sp.updated_at > NOW() - INTERVAL '30 days'
       GROUP BY DATE(sp.updated_at)
       ORDER BY date DESC`
    );

    res.json({
      success: true,
      data: {
        users: userCounts.rows,
        content: contentStats.rows[0],
        activity: activityStats.rows,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;