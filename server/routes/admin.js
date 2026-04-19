import { Router } from 'express';
import db from '../config/db.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

const router = Router();

// GET /api/admin/stats — dashboard stats using subqueries
router.get('/stats', authenticate, requireAdmin, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS total_users,
        (SELECT COUNT(*) FROM users WHERE role = 'student') AS total_students,
        (SELECT COUNT(*) FROM users WHERE role = 'admin') AS total_admins,
        (SELECT COUNT(*) FROM products WHERE available = true) AS total_products,
        (SELECT COUNT(*) FROM events) AS total_events,
        (SELECT COUNT(*) FROM events WHERE event_date > NOW()) AS upcoming_events,
        (SELECT COUNT(*) FROM complaints) AS total_complaints,
        (SELECT COUNT(*) FROM complaints WHERE status = 'pending') AS pending_complaints,
        (SELECT COUNT(*) FROM notes) AS total_notes,
        (SELECT COUNT(*) FROM messages) AS total_messages,
        (SELECT COUNT(*) FROM attendance) AS total_attendance,
        (SELECT COUNT(*) FROM subjects) AS total_subjects
    `);
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch stats.' });
  }
});

// GET /api/admin/users — list all users
router.get('/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const [users] = await db.query(
      'SELECT id, name, email, role, department, year, created_at FROM users ORDER BY created_at DESC'
    );
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// PUT /api/admin/users/:id/role — update user role (cannot demote self)
router.put('/users/:id/role', authenticate, requireAdmin, async (req, res) => {
  try {
    const { role } = req.body;
    const targetId = parseInt(req.params.id);

    // Prevent admin from demoting themselves
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot change your own role.' });
    }

    if (!['student', 'teacher', 'admin'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role.' });
    }

    await db.query('UPDATE users SET role = ? WHERE id = ?', [role, targetId]);
    res.json({ message: `Role updated to ${role}.` });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update role.' });
  }
});

// DELETE /api/admin/users/:id — remove a user account
router.delete('/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const targetId = parseInt(req.params.id);

    // Cannot delete yourself
    if (targetId === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete your own account.' });
    }

    await db.query('DELETE FROM users WHERE id = ?', [targetId]);
    res.json({ message: 'User deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

// GET /api/admin/subjects — available to all authenticated users (needed for attendance dropdowns)
router.get('/subjects', authenticate, async (req, res) => {
  try {
    const [rows] = await db.query(`
      SELECT s.*, u.name AS instructor 
      FROM subjects s 
      LEFT JOIN users u ON s.teacher_id = u.id 
      ORDER BY s.name
    `);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch subjects.' });
  }
});

// POST /api/admin/subjects
router.post('/subjects', authenticate, requireAdmin, async (req, res) => {
  try {
    const { name, code, credits, teacher_id, department } = req.body;
    const [result] = await db.query(
      'INSERT INTO subjects (name, code, credits, teacher_id, department) VALUES (?, ?, ?, ?, ?)',
      [name, code, credits || 3, teacher_id || null, department || '']
    );
    res.status(201).json({ message: 'Subject added!', id: result.insertId });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Subject code already exists.' });
    res.status(500).json({ error: 'Failed to add subject.' });
  }
});

// DELETE /api/admin/subjects/:id
router.delete('/subjects/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM subjects WHERE id = ?', [req.params.id]);
    res.json({ message: 'Subject deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete subject.' });
  }
});

// GET /api/admin/students — students list for attendance
router.get('/students', authenticate, async (req, res) => {
  try {
    const [rows] = await db.query("SELECT id, name FROM users WHERE role = 'student' ORDER BY name");
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch students.' });
  }
});

// GET /api/admin/products — list all products for moderation
router.get('/products', authenticate, requireAdmin, async (req, res) => {
  try {
    const [products] = await db.query(`
      SELECT p.*, u.name AS seller_name, u.email AS seller_email 
      FROM products p
      JOIN users u ON p.user_id = u.id
      ORDER BY p.created_at DESC
    `);
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch products.' });
  }
});

// DELETE /api/admin/products/:id — remove inappropriate product
router.delete('/products/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ?', [req.params.id]);
    res.json({ message: 'Product removed.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to remove product.' });
  }
});

export default router;
