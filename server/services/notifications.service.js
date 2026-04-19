import db from '../config/db.js';

export async function listNotifications(userId) {
  const [rows] = await db.query(
    'SELECT id, title, message, type, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50',
    [userId]
  );
  const [unread] = await db.query(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = false',
    [userId]
  );
  return { notifications: rows, unreadCount: unread[0].count };
}

export async function markAsRead(id, userId) {
  const [result] = await db.query(
    'UPDATE notifications SET is_read = true WHERE id = ? AND user_id = ?',
    [id, userId]
  );
  return result.affectedRows;
}

export async function markAllRead(userId) {
  const [result] = await db.query(
    'UPDATE notifications SET is_read = true WHERE user_id = ? AND is_read = false',
    [userId]
  );
  return result.affectedRows;
}

export async function createNotification({ user_id, title, message, type }) {
  const [result] = await db.query(
    'INSERT INTO notifications (user_id, title, message, type) VALUES (?, ?, ?, ?)',
    [user_id, title, message, type || 'info']
  );
  return result.insertId;
}

export async function broadcastToRole(role, { title, message, type }) {
  const [users] = await db.query('SELECT id FROM users WHERE role = ?', [role]);
  if (users.length === 0) return 0;

  const values = users.map(u => [u.id, title, message, type || 'info']);
  await db.query(
    'INSERT INTO notifications (user_id, title, message, type) VALUES ?',
    [values]
  );
  return users.length;
}
