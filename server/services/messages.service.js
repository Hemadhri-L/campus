import db from '../config/db.js';

// ── List all users this person has conversations with ─────────────
export async function listConversationUsers(userId) {
  const [rows] = await db.query(
    `SELECT DISTINCT
        u.id,
        u.name,
        u.role,
        u.phone_number,
        u.department
     FROM users u
     WHERE u.id <> ?
       AND (
         -- They are friends
         EXISTS (
           SELECT 1 FROM friends f
           WHERE (f.user1_id = ? AND f.user2_id = u.id)
              OR (f.user1_id = u.id AND f.user2_id = ?)
         )
         OR
         -- They have exchanged at least one marketplace message
         EXISTS (
           SELECT 1 FROM messages m
           WHERE (
             (m.sender_id = ? AND m.receiver_id = u.id)
             OR (m.sender_id = u.id AND m.receiver_id = ?)
           )
           AND m.product_id IS NOT NULL
         )
       )
     ORDER BY u.name ASC`,
    [userId, userId, userId, userId, userId]
  );
  return rows;
}

// ── Fetch messages between two users ─────────────────────────────
export async function listMessagesBetweenUsers(userAId, userBId, productId = null) {
  // When product context is provided — scope to that product thread
  if (productId !== null) {
    const [rows] = await db.query(
      `SELECT id, sender_id, receiver_id, product_id, message, created_at
       FROM messages
       WHERE (
         (sender_id = ? AND receiver_id = ?)
         OR (sender_id = ? AND receiver_id = ?)
       )
       AND product_id = ?
       ORDER BY created_at ASC`,
      [userAId, userBId, userBId, userAId, productId]
    );
    return rows;
  }

  // Normal friend chat — all messages between these two
  const [rows] = await db.query(
    `SELECT id, sender_id, receiver_id, product_id, message, created_at
     FROM messages
     WHERE (sender_id = ? AND receiver_id = ?)
        OR (sender_id = ? AND receiver_id = ?)
     ORDER BY created_at ASC`,
    [userAId, userBId, userBId, userAId]
  );
  return rows;
}

// ── Insert a new message ──────────────────────────────────────────
export async function createMessage({ sender_id, receiver_id, product_id, message }) {
  const [result] = await db.query(
    `INSERT INTO messages (sender_id, receiver_id, product_id, message)
     VALUES (?, ?, ?, ?)`,
    [sender_id, receiver_id, product_id ?? null, message]
  );

  const [rows] = await db.query(
    `SELECT id, sender_id, receiver_id, product_id, message, created_at
     FROM messages WHERE id = ?`,
    [result.insertId]
  );
  return rows[0];
}

// ── Check if a product exists (for marketplace chat validation) ───
// Replaces the old productHasUser — we no longer restrict by ownership
export async function productExists(productId) {
  const [rows] = await db.query(
    `SELECT id FROM products WHERE id = ?`,
    [productId]
  );
  return rows.length > 0;
}

// ── Legacy: kept in case used elsewhere, but NOT used in auth ─────
export async function productHasUser(productId, userId) {
  const [rows] = await db.query(
    `SELECT id FROM products WHERE id = ? AND user_id = ?`,
    [productId, userId]
  );
  return rows.length > 0;
}

// ── Delete all messages between two users ─────────────────────
export async function deleteConversation(userAId, userBId) {
  const [result] = await db.query(
    `DELETE FROM messages
     WHERE (sender_id = ? AND receiver_id = ?)
        OR (sender_id = ? AND receiver_id = ?)`,
    [userAId, userBId, userBId, userAId]
  );

  console.log(`[deleteConversation] Deleted ${result.affectedRows} messages between ${userAId} and ${userBId}`);

  return result;
}