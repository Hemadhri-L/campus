import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// GET /api/users — list all users (for searching)
router.get('/', authenticate, async (req, res) => {
  try {
    const { search } = req.query;
    let sql = 'SELECT id, name, email, role, department, avatar_url FROM users WHERE id != ?';
    const params = [req.user.id];

    if (search) {
      sql += ' AND (name LIKE ? OR email LIKE ? OR department LIKE ?)';
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    
    sql += ' ORDER BY name LIMIT 50';

    const [users] = await db.query(sql, params);
    
    // Check friend status for each
    const [friends] = await db.query(`
      SELECT user1_id, user2_id FROM friends WHERE user1_id = ? OR user2_id = ?
    `, [req.user.id, req.user.id]);
    
    const [requests] = await db.query(`
      SELECT sender_id, receiver_id, status FROM friend_requests 
      WHERE sender_id = ? OR receiver_id = ?
    `, [req.user.id, req.user.id]);

    const usersWithStatus = users.map(u => {
      let isFriend = friends.some(f => (f.user1_id === u.id) || (f.user2_id === u.id));
      let pendingSent = requests.some(r => r.sender_id === req.user.id && r.receiver_id === u.id && r.status === 'pending');
      let pendingReceived = requests.some(r => r.receiver_id === req.user.id && r.sender_id === u.id && r.status === 'pending');
      return { ...u, isFriend, pendingSent, pendingReceived };
    });

    res.json(usersWithStatus);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// GET /api/users/:id — get user profile
router.get('/:id', authenticate, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const [users] = await db.query(
      'SELECT id, name, email, role, department, year, bio, avatar_url, created_at FROM users WHERE id = ?',
      [userId]
    );

    if (users.length === 0) return res.status(404).json({ error: 'User not found.' });
    
    let u = users[0];
    
    if (userId !== req.user.id) {
      // Find friendship status
      const [friends] = await db.query(`
        SELECT id FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)
      `, [req.user.id, userId, userId, req.user.id]);
      
      const [requests] = await db.query(`
        SELECT id, sender_id, status FROM friend_requests 
        WHERE ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))
        AND status = 'pending'
      `, [req.user.id, userId, userId, req.user.id]);

      u.isFriend = friends.length > 0;
      u.pendingSent = requests.some(r => r.sender_id === req.user.id);
      u.pendingReceived = requests.some(r => r.sender_id === userId);
    }
    
    res.json(u);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch user.' });
  }
});

export default router;
