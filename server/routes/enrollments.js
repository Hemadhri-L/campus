import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

/**
 * GET /api/enrollments
 * List all enrollments with student and subject details.
 */
router.get('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT 
        e.id,
        e.student_id,
        e.subject_id,
        e.created_at,
        u.name AS student_name,
        u.email AS student_email,
        s.name AS subject_name,
        s.code AS subject_code
      FROM enrollments e
      JOIN users u ON e.student_id = u.id
      JOIN subjects s ON e.subject_id = s.id
      ORDER BY e.created_at DESC
    `);
    res.json(rows);
  } catch (err) {
    console.error('Fetch enrollments error:', err);
    res.status(500).json({ error: 'Failed to fetch enrollments.' });
  }
});

/**
 * POST /api/enrollments
 * Enroll a student in a subject.
 */
router.post('/', authenticate, requireAdmin, async (req, res) => {
  try {
    const { student_id, subject_id } = req.body;
    
    if (!student_id || !subject_id) {
      return res.status(400).json({ error: 'Student ID and Subject ID are required.' });
    }

    const [result] = await db.query(
      'INSERT INTO enrollments (student_id, subject_id) VALUES (?, ?)',
      [student_id, subject_id]
    );

    res.status(201).json({ 
      message: 'Student enrolled successfully!', 
      enrollment_id: result.insertId 
    });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Student is already enrolled in this subject.' });
    }
    console.error('Enroll student error:', err);
    res.status(500).json({ error: 'Failed to enroll student.' });
  }
});

/**
 * DELETE /api/enrollments/:id
 * Remove an enrollment.
 */
router.delete('/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const [result] = await db.query('DELETE FROM enrollments WHERE id = ?', [id]);
    
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Enrollment not found.' });
    }

    res.json({ message: 'Enrollment removed successfully.' });
  } catch (err) {
    console.error('Delete enrollment error:', err);
    res.status(500).json({ error: 'Failed to delete enrollment.' });
  }
});

export default router;
