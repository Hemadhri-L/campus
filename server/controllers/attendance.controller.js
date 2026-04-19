import {
  createAttendanceEntries,
  getStudentAttendanceCalendar,
  getStudentAttendanceSummary,
  getSubjectAttendanceCalendar,
  listAttendanceForSubjectDate,
  listEnrolledStudentsForSubject,
  listTeacherSubjects,
  subjectBelongsToTeacher,
} from '../services/attendance.service.js';

function parseDateInput(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function parseMonthInput(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return /^\d{4}-\d{2}$/.test(trimmed) ? trimmed : null;
}

export async function getTeacherSubjectsHandler(req, res) {
  try {
    const subjects = await listTeacherSubjects(req.user.id);
    return res.json(subjects);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch teacher subjects.' });
  }
}

export async function getSubjectStudentsForAttendanceHandler(req, res) {
  try {
    const subjectId = Number.parseInt(req.params.subjectId, 10);
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'subjectId must be a positive integer.' });
    }

    const date = parseDateInput(req.query.date) || new Date().toISOString().slice(0, 10);
    const allowed = req.user.role === 'admin' || await subjectBelongsToTeacher(subjectId, req.user.id);
    if (!allowed) {
      return res.status(403).json({ error: 'You are not assigned to this subject.' });
    }

    const [students, attendanceRows] = await Promise.all([
      listEnrolledStudentsForSubject(subjectId),
      listAttendanceForSubjectDate(subjectId, date),
    ]);

    const statusMap = new Map(attendanceRows.map((row) => [row.student_id, row.status]));
    const output = students.map((student) => ({
      id: student.id,
      name: student.name,
      status: statusMap.get(student.id) ?? null,
    }));

    return res.json({ subject_id: subjectId, date, students: output });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch students for attendance.' });
  }
}

export async function markAttendanceHandler(req, res) {
  try {
    const subjectId = Number.parseInt(req.body.subject_id, 10);
    const date = parseDateInput(req.body.date);
    const students = Array.isArray(req.body.students) ? req.body.students : null;

    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'subject_id must be a positive integer.' });
    }
    if (!date) {
      return res.status(400).json({ error: 'date is required in YYYY-MM-DD format.' });
    }
    if (!students || students.length === 0) {
      return res.status(400).json({ error: 'students array is required and cannot be empty.' });
    }

    const allowed = req.user.role === 'admin' || await subjectBelongsToTeacher(subjectId, req.user.id);
    if (!allowed) {
      return res.status(403).json({ error: 'You are not assigned to this subject.' });
    }

    const enrolledStudents = await listEnrolledStudentsForSubject(subjectId);
    const enrolledIds = new Set(enrolledStudents.map((s) => s.id));
    const uniqueStudentIds = new Set();
    const entries = [];

    for (const record of students) {
      const studentId = Number.parseInt(record.student_id, 10);
      const status = typeof record.status === 'string' ? record.status.trim() : '';

      if (!Number.isInteger(studentId) || studentId <= 0) {
        return res.status(400).json({ error: 'Each student_id must be a positive integer.' });
      }
      if (!['Present', 'Absent'].includes(status)) {
        return res.status(400).json({ error: 'Status must be either Present or Absent.' });
      }
      if (!enrolledIds.has(studentId)) {
        return res.status(400).json({ error: `Student ${studentId} is not enrolled in this subject.` });
      }
      if (uniqueStudentIds.has(studentId)) {
        return res.status(400).json({ error: `Duplicate student entry found for student ${studentId}.` });
      }

      uniqueStudentIds.add(studentId);
      entries.push({ student_id: studentId, subject_id: subjectId, date, status });
    }

    const result = await createAttendanceEntries(entries);
    const wasEdited = result.updatedCount > 0;

    return res.status(201).json({
      message: wasEdited
        ? 'Attendance updated successfully.'
        : 'Attendance marked successfully.',
      inserted_count: result.insertedCount,
      updated_count: result.updatedCount,
      mode: wasEdited ? 'updated' : 'created',
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to mark attendance.' });
  }
}

export async function getSubjectAttendanceCalendarHandler(req, res) {
  try {
    const subjectId = Number.parseInt(req.params.subjectId, 10);
    const month = parseMonthInput(req.query.month) || new Date().toISOString().slice(0, 7);

    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'subjectId must be a positive integer.' });
    }

    const allowed = req.user.role === 'admin' || await subjectBelongsToTeacher(subjectId, req.user.id);
    if (!allowed) {
      return res.status(403).json({ error: 'You are not assigned to this subject.' });
    }

    const data = await getSubjectAttendanceCalendar(subjectId, month);
    return res.json({ ...data, month });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch subject attendance calendar.' });
  }
}

export async function getStudentAttendanceHandler(req, res) {
  try {
    const studentId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'Student id must be a positive integer.' });
    }

    if (req.user.role === 'student' && req.user.id !== studentId) {
      return res.status(403).json({ error: 'Students can only view their own attendance.' });
    }

    const subjectWise = await getStudentAttendanceSummary(studentId);

    const totalClasses = subjectWise.reduce((sum, row) => sum + row.total_classes, 0);
    const totalPresent = subjectWise.reduce((sum, row) => sum + row.present_classes, 0);
    const overallPercentage =
      totalClasses === 0 ? 0 : Number(((totalPresent / totalClasses) * 100).toFixed(2));

    return res.json({
      student_id: studentId,
      subject_wise: subjectWise,
      overall_percentage: overallPercentage,
      warning: overallPercentage < 75 ? 'Attendance is below 75%.' : null,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch student attendance.' });
  }
}

export async function getStudentAttendanceCalendarHandler(req, res) {
  try {
    const studentId = Number.parseInt(req.params.id, 10);
    const subjectId = Number.parseInt(req.query.subject_id, 10);
    const month = parseMonthInput(req.query.month) || new Date().toISOString().slice(0, 7);

    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'Student id must be a positive integer.' });
    }
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'subject_id must be a positive integer.' });
    }
    if (req.user.role === 'student' && req.user.id !== studentId) {
      return res.status(403).json({ error: 'Students can only view their own attendance.' });
    }

    const data = await getStudentAttendanceCalendar(studentId, subjectId, month);
    if (!data) {
      return res.status(404).json({ error: 'Student is not enrolled in this subject.' });
    }

    return res.json({ ...data, student_id: studentId, month });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch student attendance calendar.' });
  }
}

export async function getStudentAttendanceSummaryHandler(req, res) {
  try {
    const subjectWise = await getStudentAttendanceSummary(req.user.id);

    const totalClasses = subjectWise.reduce((sum, row) => sum + row.total_classes, 0);
    const totalPresent = subjectWise.reduce((sum, row) => sum + row.present_classes, 0);
    const overallPercentage =
      totalClasses === 0 ? 0 : Number(((totalPresent / totalClasses) * 100).toFixed(2));

    return res.json({
      student_id: req.user.id,
      subject_wise: subjectWise,
      overall_percentage: overallPercentage,
      warning: overallPercentage < 75 ? 'Attendance is below 75%.' : null,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch attendance summary.' });
  }
}
