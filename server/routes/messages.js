import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// GET /api/messages/users — list users for chat
router.get('/users', authenticate, async (req, res) => {
  try {
    const [users] = await db.query(`
      SELECT 
        u.id, u.name, u.role, u.department, u.avatar_url,
        (SELECT COUNT(*) FROM messages m WHERE m.sender_id = u.id AND m.receiver_id = ? AND m.is_read = false) AS unread_count
      FROM users u 
      WHERE u.id != ? 
        AND (
          EXISTS (SELECT 1 FROM friends f WHERE (f.user1_id = ? AND f.user2_id = u.id) OR (f.user1_id = u.id AND f.user2_id = ?))
          OR EXISTS (SELECT 1 FROM messages m WHERE ((m.sender_id = ? AND m.receiver_id = u.id) OR (m.sender_id = u.id AND m.receiver_id = ?)) AND m.product_id IS NOT NULL)
        )
      ORDER BY unread_count DESC, u.name
    `, [req.user.id, req.user.id, req.user.id, req.user.id, req.user.id, req.user.id]);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// GET /api/messages/:userId — get conversation with a user
router.get('/:userId', authenticate, async (req, res) => {
  try {
    const otherUserId = parseInt(req.params.userId);
    const [messages] = await db.query(`
      SELECT * FROM messages
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
      ORDER BY created_at ASC
    `, [req.user.id, otherUserId, otherUserId, req.user.id]);

    // Mark as read
    await db.query(
      'UPDATE messages SET is_read = true WHERE sender_id = ? AND receiver_id = ? AND is_read = false',
      [otherUserId, req.user.id]
    );

    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch messages.' });
  }
});

// POST /api/messages — send message
router.post('/', authenticate, async (req, res) => {
  try {
    const { receiver_id, message, product_id } = req.body;
    const sender_id = req.user.id;

    // 1. Check friendship
    const [friends] = await db.query(
      'SELECT id FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)',
      [sender_id, receiver_id, receiver_id, sender_id]
    );
    let allowed = friends.length > 0;

    // 2. If not friends, check marketplace exception
    if (!allowed) {
      if (product_id) {
        const [products] = await db.query('SELECT user_id FROM products WHERE id = ?', [product_id]);
        if (products.length > 0 && (products[0].user_id == receiver_id || products[0].user_id == sender_id)) {
          allowed = true;
        }
      }
      
      if (!allowed) {
        // Check existing marketplace conversations
        const [existing] = await db.query(`
          SELECT id FROM messages 
          WHERE ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)) 
            AND product_id IS NOT NULL LIMIT 1
        `, [sender_id, receiver_id, receiver_id, sender_id]);
        if (existing.length > 0) allowed = true;
      }
    }

    if (!allowed) {
      return res.status(403).json({ error: 'You can only message your friends.' });
    }

    const [result] = await db.query(
      'INSERT INTO messages (sender_id, receiver_id, message, product_id) VALUES (?, ?, ?, ?)',
      [sender_id, receiver_id, message, product_id || null]
    );
    const [msg] = await db.query('SELECT * FROM messages WHERE id = ?', [result.insertId]);
    res.status(201).json(msg[0]);
  } catch (err) {
    res.status(500).json({ error: 'Failed to send message.' });
  }
});

export default router;
