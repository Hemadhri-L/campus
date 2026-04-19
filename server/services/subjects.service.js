import db from '../config/db.js';

function parseTeacherIds(rawTeacherIds = []) {
  return [...new Set(
    rawTeacherIds
      .map((value) => Number.parseInt(value, 10))
      .filter((value) => Number.isInteger(value) && value > 0)
  )];
}

function normalizeSubjectRows(rows) {
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    code: row.code,
    department: row.department,
    teacher_id: row.primary_teacher_id ?? null,
    teacher_ids: row.teacher_ids
      ? row.teacher_ids.split(',').map((value) => Number.parseInt(value, 10)).filter((value) => Number.isInteger(value))
      : [],
    teacher_names: row.teacher_names
      ? row.teacher_names.split('|||').filter(Boolean)
      : [],
    teacher_name: row.teacher_names
      ? row.teacher_names.split('|||').filter(Boolean).join(', ')
      : null,
  }));
}

async function syncSubjectTeachers(conn, subjectId, teacherIds) {
  await conn.query('DELETE FROM subject_teachers WHERE subject_id = ?', [subjectId]);

  if (teacherIds.length > 0) {
    const values = teacherIds.map(() => '(?, ?)').join(', ');
    const params = teacherIds.flatMap((teacherId) => [subjectId, teacherId]);
    await conn.query(
      `INSERT INTO subject_teachers (subject_id, teacher_id) VALUES ${values}`,
      params
    );
  }

  await conn.query(
    'UPDATE subjects SET teacher_id = ? WHERE id = ?',
    [teacherIds[0] ?? null, subjectId]
  );
}

export async function createSubject({ name, code, teacher_ids, department }) {
  const teacherIds = parseTeacherIds(teacher_ids);
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();

    const [result] = await conn.query(
      'INSERT INTO subjects (name, code, teacher_id, department) VALUES (?, ?, ?, ?)',
      [name, code, teacherIds[0] ?? null, department ?? null]
    );

    await syncSubjectTeachers(conn, result.insertId, teacherIds);
    await conn.commit();

    const subject = await getSubjectById(result.insertId);
    return subject;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function listSubjects() {
  const [rows] = await db.query(
    `SELECT
       s.id,
       s.name,
       s.code,
       s.department,
       s.teacher_id AS primary_teacher_id,
       GROUP_CONCAT(DISTINCT st.teacher_id ORDER BY st.teacher_id SEPARATOR ',') AS teacher_ids,
       GROUP_CONCAT(DISTINCT u.name ORDER BY u.name SEPARATOR '|||') AS teacher_names
     FROM subjects s
     LEFT JOIN subject_teachers st ON st.subject_id = s.id
     LEFT JOIN users u ON u.id = st.teacher_id
     GROUP BY s.id, s.name, s.code, s.department, s.teacher_id
     ORDER BY s.id DESC`
  );
  return normalizeSubjectRows(rows);
}

export async function getSubjectById(subjectId) {
  const [rows] = await db.query(
    `SELECT
       s.id,
       s.name,
       s.code,
       s.department,
       s.teacher_id AS primary_teacher_id,
       GROUP_CONCAT(DISTINCT st.teacher_id ORDER BY st.teacher_id SEPARATOR ',') AS teacher_ids,
       GROUP_CONCAT(DISTINCT u.name ORDER BY u.name SEPARATOR '|||') AS teacher_names
     FROM subjects s
     LEFT JOIN subject_teachers st ON st.subject_id = s.id
     LEFT JOIN users u ON u.id = st.teacher_id
     WHERE s.id = ?
     GROUP BY s.id, s.name, s.code, s.department, s.teacher_id`,
    [subjectId]
  );

  return normalizeSubjectRows(rows)[0] ?? null;
}

export async function teacherExists(teacherId) {
  const [rows] = await db.query(
    'SELECT id FROM users WHERE id = ? AND role = ?',
    [teacherId, 'teacher']
  );
  return rows.length > 0;
}

export async function teachersExist(teacherIds) {
  const normalizedIds = parseTeacherIds(teacherIds);
  if (normalizedIds.length === 0) return true;

  const placeholders = normalizedIds.map(() => '?').join(', ');
  const [rows] = await db.query(
    `SELECT id FROM users WHERE role = 'teacher' AND id IN (${placeholders})`,
    normalizedIds
  );

  return rows.length === normalizedIds.length;
}

export async function updateSubjectTeachers(subjectId, teacherIds) {
  const normalizedIds = parseTeacherIds(teacherIds);
  const conn = await db.getConnection();

  try {
    await conn.beginTransaction();
    const [existingRows] = await conn.query('SELECT id FROM subjects WHERE id = ?', [subjectId]);
    if (existingRows.length === 0) {
      await conn.rollback();
      return null;
    }

    await syncSubjectTeachers(conn, subjectId, normalizedIds);
    await conn.commit();
    return await getSubjectById(subjectId);
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
