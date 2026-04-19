import db from '../config/db.js';

export async function areFriends(userAId, userBId) {
  const [rows] = await db.query(
    `SELECT id
     FROM friends
     WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)`,
    [userAId, userBId, userBId, userAId]
  );
  return rows.length > 0;
}

export async function getFriendRequestBetweenUsers(userAId, userBId) {
  const [rows] = await db.query(
    `SELECT id, status, sender_id, receiver_id
     FROM friend_requests
     WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
     LIMIT 1`,
    [userAId, userBId, userBId, userAId]
  );
  return rows[0] || null;
}

export async function createFriendRequest(senderId, receiverId) {
  const [result] = await db.query(
    'INSERT INTO friend_requests (sender_id, receiver_id, status) VALUES (?, ?, ?)',
    [senderId, receiverId, 'pending']
  );
  return result.insertId;
}

export async function getFriendRequestById(requestId) {
  const [rows] = await db.query(
    'SELECT id, sender_id, receiver_id, status FROM friend_requests WHERE id = ?',
    [requestId]
  );
  return rows[0] || null;
}

export async function acceptFriendRequestAndCreateFriendship(requestId, senderId, receiverId) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE friend_requests SET status = ? WHERE id = ?', ['accepted', requestId]);
    await conn.query('INSERT INTO friends (user1_id, user2_id) VALUES (?, ?)', [senderId, receiverId]);
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function rejectFriendRequest(requestId) {
  await db.query('UPDATE friend_requests SET status = ? WHERE id = ?', ['rejected', requestId]);
}

export async function listFriendsData(userId) {
  const [friends] = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.phone_number
     FROM friends f
     JOIN users u ON (u.id = f.user1_id OR u.id = f.user2_id)
     WHERE (f.user1_id = ? OR f.user2_id = ?) AND u.id <> ?
     ORDER BY u.name ASC`,
    [userId, userId, userId]
  );

  const [incomingRequests] = await db.query(
    `SELECT fr.id AS request_id, fr.sender_id, u.name, u.email
     FROM friend_requests fr
     JOIN users u ON u.id = fr.sender_id
     WHERE fr.receiver_id = ? AND fr.status = 'pending'
     ORDER BY fr.id DESC`,
    [userId]
  );

  const [outgoingRequests] = await db.query(
    `SELECT fr.id AS request_id, fr.receiver_id, u.name, u.email
     FROM friend_requests fr
     JOIN users u ON u.id = fr.receiver_id
     WHERE fr.sender_id = ? AND fr.status = 'pending'
     ORDER BY fr.id DESC`,
    [userId]
  );

  return { friends, incomingRequests, outgoingRequests };
}
