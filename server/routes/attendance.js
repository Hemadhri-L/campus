import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, requireTeacher } from '../middleware/auth.js';

const router = Router();

// ============================================================
// TEACHER ENDPOINTS
// ============================================================

// Teacher: Get subjects they teach
router.get('/subjects', authenticate, requireTeacher, async (req, res) => {
  try {
    let sql = 'SELECT id, name, code, department FROM subjects';
    let params = [];

    // Admins see all, teachers see only theirs
    if (req.user.role === 'teacher') {
      sql += ' WHERE teacher_id = ?';
      params.push(req.user.id);
    }
    
    const [subjects] = await db.query(sql, params);
    res.json(subjects);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch subjects.' });
  }
});

// Teacher: Get enrolled students for a subject + date
router.get('/subject/:id', authenticate, requireTeacher, async (req, res) => {
  try {
    const subjectId = parseInt(req.params.id);
    const date = req.query.date || new Date().toISOString().split('T')[0];

    // Verify teacher owns this subject
    if (req.user.role === 'teacher') {
      const [subs] = await db.query('SELECT id FROM subjects WHERE id = ? AND teacher_id = ?', [subjectId, req.user.id]);
      if (subs.length === 0) return res.status(403).json({ error: 'Not authorized for this subject.' });
    }

    // Get students enrolled in this subject, left join on attendance for this date
    const [students] = await db.query(`
      SELECT 
        u.id AS student_id,
        u.name,
        u.email,
        a.status
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      LEFT JOIN attendance a ON a.student_id = u.id AND a.subject_id = e.subject_id AND DATE(a.date) = ?
      WHERE e.subject_id = ?
      ORDER BY u.name ASC
    `, [date, subjectId]);

    res.json(students);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch students for attendance.' });
  }
});

// Teacher: Mark attendance
router.post('/mark', authenticate, requireTeacher, async (req, res) => {
  try {
    const { subject_id, date, students } = req.body;
    
    if (!subject_id || !date || !Array.isArray(students)) {
      return res.status(400).json({ error: 'Invalid input data.' });
    }

    if (req.user.role === 'teacher') {
      const [subs] = await db.query('SELECT id FROM subjects WHERE id = ? AND teacher_id = ?', [subject_id, req.user.id]);
      if (subs.length === 0) return res.status(403).json({ error: 'Not authorized for this subject.' });
    }

    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();

      // Loop through and insert/update
      // Uses ON DUPLICATE KEY UPDATE to prevent duplicates for same student+subject+date
      const query = `
        INSERT INTO attendance (student_id, subject_id, date, status, marked_by) 
        VALUES (?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE status = VALUES(status), marked_by = VALUES(marked_by)
      `;

      for (let s of students) {
        if (s.status === 'Present' || s.status === 'Absent') {
           await conn.query(query, [s.student_id, subject_id, date, s.status, req.user.id]);
        }
      }

      await conn.commit();
      res.json({ message: 'Attendance marked successfully.' });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    console.error('Mark attendance err:', err);
    res.status(500).json({ error: 'Failed to mark attendance.' });
  }
});

// Student: Get summary for dashboard
router.get('/summary', authenticate, async (req, res) => {
  try {
    // Reuse the same logic as student/:id but for self
    const targetUserId = req.user.id;

    // Subject-wise percentage
    const [subjectStats] = await db.query(`
      SELECT 
        s.id AS subject_id,
        s.name AS name,
        s.code AS code,
        COUNT(a.id) AS total_classes,
        SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_count,
        SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_count,
        ROUND((SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0)) * 100, 1) AS percentage
      FROM enrollments e
      JOIN subjects s ON e.subject_id = s.id
      LEFT JOIN attendance a ON a.subject_id = s.id AND a.student_id = e.student_id
      WHERE e.student_id = ?
      GROUP BY s.id, s.name, s.code
    `, [targetUserId]);

    let totalPresent = 0;
    let totalClasses = 0;
    subjectStats.forEach(stat => {
       totalClasses += stat.total_classes;
       totalPresent += Number(stat.present_count);
    });

    let overall = 0;
    if (totalClasses > 0) {
      overall = Math.round((totalPresent / totalClasses) * 100);
    }

    res.json({
      overall,
      subjects: subjectStats
    });
  } catch (err) {
    console.error('Attendance summary error:', err);
    res.status(500).json({ error: 'Failed to fetch attendance summary.' });
  }
});

// Student/Admin: View attendance stats
router.get('/student/:id', authenticate, async (req, res) => {
  try {
    const targetUserId = parseInt(req.params.id);

    // Prevent student from viewing others
    if (req.user.role === 'student' && req.user.id !== targetUserId) {
      return res.status(403).json({ error: 'Unauthorized to view others attendance.' });
    }

    // Subject-wise percentage
    const [subjectStats] = await db.query(`
      SELECT 
        s.id AS subject_id,
        s.name AS subject_name,
        s.code AS subject_code,
        COUNT(a.id) AS total_classes,
        SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_classes,
        SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_classes,
        ROUND((SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) / COUNT(a.id)) * 100, 1) AS percentage
      FROM enrollments e
      JOIN subjects s ON e.subject_id = s.id
      LEFT JOIN attendance a ON a.subject_id = s.id AND a.student_id = e.student_id
      WHERE e.student_id = ?
      GROUP BY s.id, s.name, s.code
    `, [targetUserId]);

    // Overall stats (if total > 0)
    let overallPercentage = null;
    let totalPresent = 0;
    let totalClasses = 0;

    subjectStats.forEach(stat => {
       totalClasses += stat.total_classes;
       totalPresent += Number(stat.present_classes);
    });

    if (totalClasses > 0) {
      overallPercentage = Math.round((totalPresent / totalClasses) * 10) / 10 * 100; // Actually wait, it's simpler:
      overallPercentage = Math.round((totalPresent / totalClasses) * 1000) / 10;
    }

    res.json({
      student_id: targetUserId,
      overall_percentage: overallPercentage,
      subjects: subjectStats
    });
  } catch (err) {
    console.error("fetch student attendance err:", err);
    res.status(500).json({ error: 'Failed to fetch attendance.' });
  }
});

export default router;
