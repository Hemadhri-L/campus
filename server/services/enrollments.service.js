import db from '../config/db.js';

export async function listEnrollments() {
  const [rows] = await db.query(
    `SELECT e.id, e.student_id, e.subject_id, e.created_at, 
            u.name AS student_name, u.email AS student_email, 
            s.name AS subject_name, s.code AS subject_code
     FROM enrollments e
     JOIN users u ON u.id = e.student_id
     JOIN subjects s ON s.id = e.subject_id
     ORDER BY e.id DESC`
  );
  return rows;
}

export async function createEnrollment({ student_id, subject_id }) {
  const [result] = await db.query(
    'INSERT INTO enrollments (student_id, subject_id, created_at) VALUES (?, ?, NOW())',
    [student_id, subject_id]
  );
  return result.insertId;
}

export async function deleteEnrollmentById(id) {
  const [result] = await db.query('DELETE FROM enrollments WHERE id = ?', [id]);
  return result.affectedRows;
}

export async function studentExists(studentId) {
  const [rows] = await db.query('SELECT id FROM users WHERE id = ? AND role = ?', [
    studentId,
    'student',
  ]);
  return rows.length > 0;
}

export async function subjectExists(subjectId) {
  const [rows] = await db.query('SELECT id FROM subjects WHERE id = ?', [subjectId]);
  return rows.length > 0;
}
