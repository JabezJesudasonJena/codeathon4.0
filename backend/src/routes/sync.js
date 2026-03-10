const express = require('express');
const db = require('../db');
const { authenticate } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Upload sync data from device
router.post('/upload', authenticate, async (req, res, next) => {
  try {
    const { deviceId, progressData, quizAttempts, lastSyncTimestamp } = req.body;

    const syncLog = await db.query(
      `INSERT INTO sync_log (device_id, user_id, sync_type, entity_type, entity_count, status)
       VALUES ($1, $2, 'upload', 'mixed', $3, 'in_progress')
       RETURNING id`,
      [deviceId, req.user.id, (progressData?.length || 0) + (quizAttempts?.length || 0)]
    );

    const syncId = syncLog.rows[0].id;
    let synced = 0;

    // Sync progress data
    if (progressData && progressData.length > 0) {
      for (const progress of progressData) {
        await db.query(
          `INSERT INTO student_progress (student_id, lesson_id, progress_percent, time_spent_seconds, last_position, status)
           VALUES ($1, $2, $3, $4, $5, $6)
           ON CONFLICT (student_id, lesson_id)
           DO UPDATE SET
             progress_percent = GREATEST(student_progress.progress_percent, EXCLUDED.progress_percent),
             time_spent_seconds = student_progress.time_spent_seconds + EXCLUDED.time_spent_seconds,
             last_position = EXCLUDED.last_position,
             status = CASE WHEN EXCLUDED.progress_percent > student_progress.progress_percent THEN EXCLUDED.status ELSE student_progress.status END,
             updated_at = NOW()`,
          [req.user.id, progress.lessonId, progress.progressPercent, progress.timeSpentSeconds, progress.lastPosition, progress.status]
        );
        synced++;
      }
    }

    // Sync quiz attempts
    if (quizAttempts && quizAttempts.length > 0) {
      for (const attempt of quizAttempts) {
        await db.query(
          `INSERT INTO quiz_attempts (student_id, quiz_id, score, total_points, answers, time_taken_seconds, completed_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [req.user.id, attempt.quizId, attempt.score, attempt.totalPoints, JSON.stringify(attempt.answers), attempt.timeTakenSeconds, attempt.completedAt]
        );
        synced++;
      }
    }

    // Mark sync as completed
    await db.query(
      `UPDATE sync_log SET status = 'completed', entity_count = $1, completed_at = NOW() WHERE id = $2`,
      [synced, syncId]
    );

    logger.info(`Sync upload completed for user ${req.user.id}: ${synced} entities`);

    res.json({ success: true, data: { syncId, syncedCount: synced } });
  } catch (err) {
    next(err);
  }
});

// Download new content and updates for device
router.post('/download', authenticate, async (req, res, next) => {
  try {
    const { deviceId, lastSyncTimestamp, requestedSubjects } = req.body;

    const syncTime = lastSyncTimestamp ? new Date(lastSyncTimestamp) : new Date(0);

    // Get new/updated lessons
    const lessons = await db.query(
      `SELECT id, title, description, subject_id, content_type, content_url, content_text,
              thumbnail_url, duration_minutes, difficulty_level, grade, file_size_bytes, version
       FROM lessons
       WHERE is_published = true AND updated_at > $1
       ORDER BY updated_at
       LIMIT $2`,
      [syncTime, parseInt(process.env.SYNC_BATCH_SIZE, 10) || 50]
    );

    // Get student's server-side progress
    const progress = await db.query(
      `SELECT lesson_id, progress_percent, time_spent_seconds, status, updated_at
       FROM student_progress
       WHERE student_id = $1 AND updated_at > $2`,
      [req.user.id, syncTime]
    );

    // Get new quizzes
    const quizzes = await db.query(
      `SELECT q.*, json_agg(json_build_object(
         'id', qq.id, 'questionText', qq.question_text, 'questionType', qq.question_type,
         'options', qq.options, 'correctAnswer', qq.correct_answer, 'points', qq.points
       )) as questions
       FROM quizzes q
       LEFT JOIN quiz_questions qq ON q.id = qq.quiz_id
       WHERE q.is_published = true AND q.updated_at > $1
       GROUP BY q.id`,
      [syncTime]
    );

    // Log sync
    await db.query(
      `INSERT INTO sync_log (device_id, user_id, sync_type, entity_type, entity_count, status, completed_at)
       VALUES ($1, $2, 'download', 'mixed', $3, 'completed', NOW())`,
      [deviceId, req.user.id, lessons.rows.length + quizzes.rows.length]
    );

    res.json({
      success: true,
      data: {
        lessons: lessons.rows,
        progress: progress.rows,
        quizzes: quizzes.rows,
        syncTimestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
});

// Get sync status
router.get('/status', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT * FROM sync_log
       WHERE user_id = $1
       ORDER BY started_at DESC
       LIMIT 10`,
      [req.user.id]
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

module.exports = router;