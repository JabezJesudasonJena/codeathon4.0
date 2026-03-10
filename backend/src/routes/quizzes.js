const express = require('express');
const db = require('../db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Get quizzes for a lesson
router.get('/lesson/:lessonId', authenticate, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT q.*, COUNT(qq.id) as question_count
       FROM quizzes q
       LEFT JOIN quiz_questions qq ON q.id = qq.quiz_id
       WHERE q.lesson_id = $1 AND q.is_published = true
       GROUP BY q.id
       ORDER BY q.created_at`,
      [req.params.lessonId]
    );
    res.json({ success: true, data: result.rows });
  } catch (err) {
    next(err);
  }
});

// Get quiz with questions
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const quiz = await db.query('SELECT * FROM quizzes WHERE id = $1', [req.params.id]);
    if (quiz.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Quiz not found' });
    }

    const questions = await db.query(
      'SELECT id, question_text, question_type, options, points, order_index FROM quiz_questions WHERE quiz_id = $1 ORDER BY order_index',
      [req.params.id]
    );

    // Hide correct answers for students
    const sanitizedQuestions = req.user.role === 'student'
      ? questions.rows.map(({ correct_answer, ...q }) => q)
      : questions.rows;

    res.json({
      success: true,
      data: { ...quiz.rows[0], questions: sanitizedQuestions },
    });
  } catch (err) {
    next(err);
  }
});

// Create quiz (teachers only)
router.post('/', authenticate, authorize('teacher', 'admin'), async (req, res, next) => {
  try {
    const { lessonId, title, description, timeLimitMinutes, passingScore, questions } = req.body;

    const quizResult = await db.query(
      `INSERT INTO quizzes (lesson_id, title, description, teacher_id, time_limit_minutes, passing_score)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [lessonId, title, description, req.user.id, timeLimitMinutes, passingScore || 60]
    );

    const quiz = quizResult.rows[0];

    // Insert questions
    if (questions && questions.length > 0) {
      for (let i = 0; i < questions.length; i++) {
        const q = questions[i];
        await db.query(
          `INSERT INTO quiz_questions (quiz_id, question_text, question_type, options, correct_answer, points, order_index)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [quiz.id, q.questionText, q.questionType, JSON.stringify(q.options), q.correctAnswer, q.points || 1, i]
        );
      }
    }

    res.status(201).json({ success: true, data: quiz });
  } catch (err) {
    next(err);
  }
});

// Submit quiz attempt (students)
router.post('/:id/attempt', authenticate, authorize('student'), async (req, res, next) => {
  try {
    const { answers, timeTakenSeconds } = req.body;
    const quizId = req.params.id;

    // Get correct answers
    const questions = await db.query(
      'SELECT id, correct_answer, points FROM quiz_questions WHERE quiz_id = $1',
      [quizId]
    );

    let score = 0;
    let totalPoints = 0;

    for (const question of questions.rows) {
      totalPoints += question.points;
      const studentAnswer = answers[question.id];
      if (studentAnswer && studentAnswer.toString().toLowerCase() === question.correct_answer.toLowerCase()) {
        score += question.points;
      }
    }

    const result = await db.query(
      `INSERT INTO quiz_attempts (student_id, quiz_id, score, total_points, answers, time_taken_seconds, completed_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       RETURNING *`,
      [req.user.id, quizId, score, totalPoints, JSON.stringify(answers), timeTakenSeconds]
    );

    res.json({ success: true, data: { ...result.rows[0], score, totalPoints } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;