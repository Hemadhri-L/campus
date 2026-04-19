import { Router } from 'express';
import db from '../config/db.js';
import { authenticateToken } from '../middleware/authenticateToken.js';

const router = Router();

// GET /api/complaints
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT c.*, u.name AS user_name
      FROM complaints c
      JOIN users u ON c.user_id = u.id
    `;
    const conditions = [];
    const params = [];

    if (req.user.role !== 'admin') {
      conditions.push('c.user_id = ?');
      params.push(req.user.id);
    }
    if (status) { conditions.push('c.status = ?'); params.push(status); }
    if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
    sql += ' ORDER BY c.created_at DESC';

    const [rows] = await db.query(sql, params);

    // Stats
    const [stats] = await db.query(`
      SELECT status, COUNT(*) AS count FROM complaints
      ${req.user.role !== 'admin' ? 'WHERE user_id = ?' : ''}
      GROUP BY status
    `, req.user.role !== 'admin' ? [req.user.id] : []);

    res.json({ complaints: rows, stats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch complaints.' });
  }
});

// POST /api/complaints — submit complaint
router.post('/', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'student') {
      return res.status(403).json({ error: 'Only students can submit complaints.' });
    }

    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'Other';

    if (!title || !description) {
      return res.status(400).json({ error: 'Title and description are required.' });
    }

    const [result] = await db.query(
      'INSERT INTO complaints (user_id, title, description, category) VALUES (?, ?, ?, ?)',
      [req.user.id, title, description, category || 'Other']
    );
    res.status(201).json({ message: 'Complaint submitted!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to submit complaint.' });
  }
});

// PUT /api/complaints/:id — admin update status
router.put('/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only admins can respond to complaints.' });
    }

    const allowedStatuses = new Set(['pending', 'in_review', 'resolved', 'fixed', 'rejected']);
    const status = typeof req.body.status === 'string' ? req.body.status.trim() : '';
    const adminResponse =
      typeof req.body.admin_response === 'string' ? req.body.admin_response.trim() : '';

    if (!allowedStatuses.has(status)) {
      return res.status(400).json({ error: 'Invalid complaint status.' });
    }

    const [result] = await db.query(
      'UPDATE complaints SET status = ?, admin_response = ? WHERE id = ?',
      [status, adminResponse, req.params.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Complaint not found.' });
    }
    res.json({ message: 'Complaint updated.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update complaint.' });
  }
});

export default router;
