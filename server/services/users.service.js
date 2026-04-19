import db from '../config/db.js';

export async function searchUsers(query, currentUserId) {
  let sql = `
    SELECT id, name, email, role, department, avatar_url 
    FROM users 
    WHERE id <> ?
  `;
  const params = [currentUserId];

  if (query) {
    sql += ' AND (name LIKE ? OR email LIKE ? OR department LIKE ?)';
    params.push(`%${query}%`, `%${query}%`, `%${query}%`);
  }

  sql += ' ORDER BY name LIMIT 50';

  const [users] = await db.query(sql, params);

  // Check friend status for each
  const [friends] = await db.query(
    'SELECT user1_id, user2_id FROM friends WHERE user1_id = ? OR user2_id = ?',
    [currentUserId, currentUserId]
  );

  const [requests] = await db.query(
    'SELECT sender_id, receiver_id, status FROM friend_requests WHERE sender_id = ? OR receiver_id = ?',
    [currentUserId, currentUserId]
  );

  return users.map(u => {
    const isFriend = friends.some(f => f.user1_id === u.id || f.user2_id === u.id);
    const pendingSent = requests.some(
      r => r.sender_id === currentUserId && r.receiver_id === u.id && r.status === 'pending'
    );
    const pendingReceived = requests.some(
      r => r.receiver_id === currentUserId && r.sender_id === u.id && r.status === 'pending'
    );
    return { ...u, isFriend, pendingSent, pendingReceived };
  });
}

export async function getUserProfile(id, currentUserId) {
  const [users] = await db.query(
    'SELECT id, name, email, role, department, year, bio, phone_number, avatar_url, created_at FROM users WHERE id = ?',
    [id]
  );

  if (users.length === 0) return null;

  const u = users[0];

  if (id !== currentUserId) {
    const [friends] = await db.query(
      'SELECT id FROM friends WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)',
      [currentUserId, id, id, currentUserId]
    );

    const [requests] = await db.query(
      `SELECT id, sender_id, status FROM friend_requests 
       WHERE ((sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?))
       AND status = 'pending'`,
      [currentUserId, id, id, currentUserId]
    );

    u.isFriend = friends.length > 0;
    u.pendingSent = requests.some(r => r.sender_id === currentUserId);
    u.pendingReceived = requests.some(r => r.sender_id === id);
  }

  return u;
}
