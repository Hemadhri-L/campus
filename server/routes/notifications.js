import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// GET /api/notifications
router.get('/', authenticate, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
      [req.user.id]
    );
    const [unread] = await db.query(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = false',
      [req.user.id]
    );
    res.json({ notifications: rows, unreadCount: unread[0].count });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notifications.' });
  }
});

// PUT /api/notifications/:id/read
router.put('/:id/read', authenticate, async (req, res) => {
  try {
    await db.query('UPDATE notifications SET is_read = true WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ message: 'Marked as read.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

// PUT /api/notifications/read-all
router.put('/read-all', authenticate, async (req, res) => {
  try {
    await db.query('UPDATE notifications SET is_read = true WHERE user_id = ? AND is_read = false', [req.user.id]);
    res.json({ message: 'All marked as read.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

// POST /api/notifications — send notification to a specific user (admin)
router.post('/', authenticate, async (req, res) => {
  try {
    const { user_id, title, message, type } = req.body;
    if (!user_id || !title || !message) {
      return res.status(400).json({ error: 'user_id, title and message are required.' });
    }
    await db.query(
      'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
      [user_id, title, message, type || 'info']
    );
    res.status(201).json({ message: 'Notification sent.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send notification.' });
  }
});

// POST /api/notifications/broadcast — send to all students (admin only)
router.post('/broadcast', authenticate, async (req, res) => {
  try {
    const { title, message, type } = req.body;
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    if (!title || !message) {
      return res.status(400).json({ error: 'title and message are required.' });
    }
    const [students] = await db.query("SELECT id FROM users WHERE role = 'student'");
    if (students.length === 0) {
      return res.json({ message: 'No students to notify.', count: 0 });
    }
    const values = students.map(s => [s.id, title, message, type || 'info']);
    await db.query(
      'INSERT INTO notifications (user_id, title, message, type) VALUES ?',
      [values]
    );
    res.status(201).json({ message: `Notification broadcast to ${students.length} students.`, count: students.length });
  } catch (err) {
    console.error('Broadcast error:', err);
    res.status(500).json({ error: 'Failed to broadcast notification.' });
  }
});

export default router;
