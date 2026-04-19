import db from '../config/db.js';

export async function listTeacherSubjects(teacherId) {
  const [rows] = await db.query(
    `SELECT DISTINCT s.id, s.name, s.code, s.teacher_id
     FROM subjects s
     LEFT JOIN subject_teachers st ON st.subject_id = s.id
     WHERE s.teacher_id = ? OR st.teacher_id = ?
     ORDER BY s.id DESC`,
    [teacherId, teacherId]
  );
  return rows;
}

export async function listTeacherSubjectsWithDetails(teacherId) {
  const [rows] = await db.query(
    `SELECT
       s.id,
       s.name,
       s.code,
       s.department,
       COUNT(DISTINCT e.id) AS enrolled_students
     FROM subjects s
     LEFT JOIN subject_teachers st ON st.subject_id = s.id
     LEFT JOIN enrollments e ON e.subject_id = s.id
     WHERE s.teacher_id = ? OR st.teacher_id = ?
     GROUP BY s.id, s.name, s.code, s.department
     ORDER BY s.name ASC`,
    [teacherId, teacherId]
  );
  return rows;
}

export async function subjectBelongsToTeacher(subjectId, teacherId) {
  const [rows] = await db.query(
    `SELECT s.id
     FROM subjects s
     LEFT JOIN subject_teachers st ON st.subject_id = s.id
     WHERE s.id = ? AND (s.teacher_id = ? OR st.teacher_id = ?)
     LIMIT 1`,
    [subjectId, teacherId, teacherId]
  );
  return rows.length > 0;
}

export async function listEnrolledStudentsForSubject(subjectId) {
  const [rows] = await db.query(
    `SELECT u.id, u.name
     FROM users u
     JOIN enrollments e ON u.id = e.student_id
     WHERE e.subject_id = ?
     ORDER BY u.name ASC`,
    [subjectId]
  );
  return rows;
}

export async function listAttendanceForSubjectDate(subjectId, date) {
  const [rows] = await db.query(
    `SELECT student_id, status
     FROM attendance
     WHERE subject_id = ? AND date = ?`,
    [subjectId, date]
  );
  return rows;
}

export async function createAttendanceEntries(entries) {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    let insertedCount = 0;
    let updatedCount = 0;
    for (const entry of entries) {
      const [result] = await conn.query(
        `INSERT INTO attendance (student_id, subject_id, date, status)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE status = VALUES(status)`,
        [entry.student_id, entry.subject_id, entry.date, entry.status]
      );
      if (result.affectedRows === 1) {
        insertedCount += 1;
      } else if (result.affectedRows === 2) {
        updatedCount += 1;
      }
    }
    await conn.commit();
    return { insertedCount, updatedCount };
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

export async function getSubjectAttendanceCalendar(subjectId, month) {
  const [attendanceRows] = await db.query(
    `SELECT
       a.date,
       COUNT(*) AS marked_count,
       SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_count,
       SUM(CASE WHEN a.status = 'Absent' THEN 1 ELSE 0 END) AS absent_count
     FROM attendance a
     WHERE a.subject_id = ?
       AND DATE_FORMAT(a.date, '%Y-%m') = ?
     GROUP BY a.date
     ORDER BY a.date ASC`,
    [subjectId, month]
  );

  const [[subjectRow]] = await db.query(
    `SELECT
       s.id,
       s.name,
       s.code,
       COUNT(DISTINCT e.id) AS total_students
     FROM subjects s
     LEFT JOIN enrollments e ON e.subject_id = s.id
     WHERE s.id = ?
     GROUP BY s.id, s.name, s.code`,
    [subjectId]
  );

  return {
    subject_id: subjectId,
    subject_name: subjectRow?.name ?? null,
    subject_code: subjectRow?.code ?? null,
    total_students: Number(subjectRow?.total_students) || 0,
    days: attendanceRows.map((row) => {
      // MySQL date columns come back as JS Date objects in UTC.
      // Use local date parts to avoid timezone offset shifting the date.
      let dateStr;
      if (row.date instanceof Date) {
        const y = row.date.getFullYear();
        const m = String(row.date.getMonth() + 1).padStart(2, '0');
        const d = String(row.date.getDate()).padStart(2, '0');
        dateStr = `${y}-${m}-${d}`;
      } else {
        dateStr = String(row.date).slice(0, 10);
      }
      return {
        date: dateStr,
        marked_count: Number(row.marked_count) || 0,
        present_count: Number(row.present_count) || 0,
        absent_count: Number(row.absent_count) || 0,
        total_students: Number(subjectRow?.total_students) || 0,
      };
    }),
  };
}

export async function getStudentAttendanceCalendar(studentId, subjectId, month) {
  const [[subjectRow]] = await db.query(
    `SELECT s.id, s.name, s.code
     FROM enrollments e
     JOIN subjects s ON s.id = e.subject_id
     WHERE e.student_id = ? AND e.subject_id = ?
     LIMIT 1`,
    [studentId, subjectId]
  );

  if (!subjectRow) {
    return null;
  }

  const [rows] = await db.query(
    `SELECT date, status
     FROM attendance
     WHERE student_id = ? AND subject_id = ? AND DATE_FORMAT(date, '%Y-%m') = ?
     ORDER BY date ASC`,
    [studentId, subjectId, month]
  );

  return {
    subject_id: subjectRow.id,
    subject_name: subjectRow.name,
    subject_code: subjectRow.code,
    days: rows.map((row) => {
      // Use local date parts to avoid UTC timezone offset shifting the date
      let dateStr;
      if (row.date instanceof Date) {
        const y = row.date.getFullYear();
        const m = String(row.date.getMonth() + 1).padStart(2, '0');
        const d = String(row.date.getDate()).padStart(2, '0');
        dateStr = `${y}-${m}-${d}`;
      } else {
        dateStr = String(row.date).slice(0, 10);
      }
      return {
        date: dateStr,
        status: row.status,
      };
    }),
  };
}

export async function getStudentAttendanceSummary(studentId) {
  const [rows] = await db.query(
    `SELECT
       s.id AS subject_id,
        s.name AS subject_name,
       s.code AS subject_code,
       COUNT(a.id) AS total_classes,
       SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) AS present_classes,
       ROUND(
         (SUM(CASE WHEN a.status = 'Present' THEN 1 ELSE 0 END) / NULLIF(COUNT(a.id), 0)) * 100,
         2
       ) AS attendance_percentage
     FROM enrollments e
     JOIN subjects s ON s.id = e.subject_id
     LEFT JOIN attendance a
       ON a.student_id = e.student_id
      AND a.subject_id = e.subject_id
     WHERE e.student_id = ?
     GROUP BY s.id, s.name
     ORDER BY s.name ASC`,
    [studentId]
  );

  return rows.map((row) => ({
    subject_id: row.subject_id,
    subject_name: row.subject_name,
    subject_code: row.subject_code,
    total_classes: Number(row.total_classes) || 0,
    present_classes: Number(row.present_classes) || 0,
    attendance_percentage:
      row.attendance_percentage === null ? 0 : Number(row.attendance_percentage),
  }));
}
