import db from '../config/db.js';

export async function listUsers() {
  const [rows] = await db.query(
    'SELECT id, name, email, role, phone_number, created_at FROM users ORDER BY id DESC'
  );
  return rows;
}

export async function deleteUserById(id) {
  const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
  return result.affectedRows;
}

export async function updateUserRole(id, role) {
  await db.query('UPDATE users SET role = ? WHERE id = ?', [role, id]);
  const [rows] = await db.query(
    'SELECT id, name, email, role, phone_number, created_at FROM users WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

export async function listProductsForModeration() {
  const [rows] = await db.query(
    `SELECT p.id, p.user_id, p.title, p.description, p.price, p.image_url, p.created_at,
            u.name AS seller_name, u.email AS seller_email, u.phone_number AS seller_phone
     FROM products p
     JOIN users u ON u.id = p.user_id
     ORDER BY p.id DESC`
  );
  return rows;
}

export async function deleteProductById(id) {
  const [result] = await db.query('DELETE FROM products WHERE id = ?', [id]);
  return result.affectedRows;
}

export async function listStudents() {
  const [rows] = await db.query(
    "SELECT id, name, email, phone_number, created_at FROM users WHERE role = 'student' ORDER BY id DESC"
  );
  return rows;
}

export async function getSystemStats() {
  const [[{ count: userCount }]] = await db.query('SELECT COUNT(*) AS count FROM users');
  const [[{ count: subjectCount }]] = await db.query('SELECT COUNT(*) AS count FROM subjects');
  const [[{ count: enrollmentCount }]] = await db.query('SELECT COUNT(*) AS count FROM enrollments');
  const [[{ count: productCount }]] = await db.query('SELECT COUNT(*) AS count FROM products');
  const [[{ count: attendanceCount }]] = await db.query('SELECT COUNT(*) AS count FROM attendance');
  const [[{ count: notesCount }]] = await db.query('SELECT COUNT(*) AS count FROM notes');
  const [[{ count: complaintsCount }]] = await db.query('SELECT COUNT(*) AS count FROM complaints');
  const [[{ count: pendingComplaintsCount }]] = await db.query(
    "SELECT COUNT(*) AS count FROM complaints WHERE status IN ('pending', 'in_review')"
  );

  return {
    users: userCount,
    subjects: subjectCount,
    enrollments: enrollmentCount,
    products: productCount,
    attendance: attendanceCount,
    notes: notesCount,
    complaints: complaintsCount,
    pending_complaints: pendingComplaintsCount,
  };
}
