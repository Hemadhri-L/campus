import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// GET /api/friends — list all friends and pending requests
router.get('/', authenticate, async (req, res) => {
  try {
    const userId = req.user.id;

    // Get confirmed friends
    const [friends] = await db.query(`
      SELECT u.id, u.name, u.email, u.avatar_url, u.role, u.department
      FROM friends f
      JOIN users u ON (f.user1_id = u.id OR f.user2_id = u.id)
      WHERE (f.user1_id = ? OR f.user2_id = ?) AND u.id != ?
    `, [userId, userId, userId]);

    // Get pending incoming requests
    const [incomingRequests] = await db.query(`
      SELECT fr.id AS request_id, u.id AS sender_id, u.name, u.email, fr.created_at
      FROM friend_requests fr
      JOIN users u ON fr.sender_id = u.id
      WHERE fr.receiver_id = ? AND fr.status = 'pending'
    `, [userId]);
    
    // Get pending outgoing requests
    const [outgoingRequests] = await db.query(`
      SELECT fr.id AS request_id, u.id AS receiver_id, u.name, u.email, fr.created_at
      FROM friend_requests fr
      JOIN users u ON fr.receiver_id = u.id
      WHERE fr.sender_id = ? AND fr.status = 'pending'
    `, [userId]);

    res.json({ friends, incomingRequests, outgoingRequests });
  } catch (err) {
    console.error('Fetch friends err:', err);
    res.status(500).json({ error: 'Failed to fetch friends.' });
  }
});

// POST /api/friends/request — send a friend request
router.post('/request', authenticate, async (req, res) => {
  try {
    const { receiver_id } = req.body;
    const sender_id = req.user.id;

    if (sender_id == receiver_id) {
      return res.status(400).json({ error: 'Cannot send request to yourself.' });
    }

    // Check if already friends
    const [existingFriends] = await db.query(`
      SELECT id FROM friends 
      WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)
    `, [sender_id, receiver_id, receiver_id, sender_id]);
    
    if (existingFriends.length > 0) {
      return res.status(400).json({ error: 'Already friends.' });
    }

    // Check if request already exists
    const [existingRequests] = await db.query(`
      SELECT id, status FROM friend_requests 
      WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
    `, [sender_id, receiver_id, receiver_id, sender_id]);

    if (existingRequests.length > 0) {
      return res.status(400).json({ error: 'Request already sent or pending.' });
    }

    await db.query(
      'INSERT INTO friend_requests (sender_id, receiver_id) VALUES (?, ?)',
      [sender_id, receiver_id]
    );

    res.status(201).json({ message: 'Friend request sent.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to send friend request.' });
  }
});

// POST /api/friends/accept — accept a friend request
router.post('/accept', authenticate, async (req, res) => {
  try {
    const { request_id, action } = req.body; // action: 'accept' or 'reject'
    const userId = req.user.id;

    // Verify request
    const [requests] = await db.query(
      'SELECT sender_id, receiver_id, status FROM friend_requests WHERE id = ?',
      [request_id]
    );

    if (requests.length === 0) return res.status(404).json({ error: 'Request not found.' });
    if (requests[0].receiver_id !== userId) return res.status(403).json({ error: 'Unauthorized.' });
    if (requests[0].status !== 'pending') return res.status(400).json({ error: 'Already processed.' });

    if (action === 'reject') {
      await db.query('UPDATE friend_requests SET status = "rejected" WHERE id = ?', [request_id]);
      return res.json({ message: 'Request rejected.' });
    }

    // Accept request
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      
      // Mark as accepted
      await conn.query('UPDATE friend_requests SET status = "accepted" WHERE id = ?', [request_id]);
      
      // Create friendship
      await conn.query(
        'INSERT INTO friends (user1_id, user2_id) VALUES (?, ?)',
        [requests[0].sender_id, userId]
      );
      
      await conn.commit();
      res.json({ message: 'Friend request accepted!' });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  } catch (err) {
    res.status(500).json({ error: 'Failed to process request.' });
  }
});

export default router;
