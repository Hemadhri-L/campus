import {
  createEnrollment,
  deleteEnrollmentById,
  listEnrollments,
  studentExists,
  subjectExists,
} from '../services/enrollments.service.js';

export async function getEnrollmentsHandler(_req, res) {
  try {
    const enrollments = await listEnrollments();
    return res.json(enrollments);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch enrollments.' });
  }
}

export async function createEnrollmentHandler(req, res) {
  try {
    const studentId = Number.parseInt(req.body.student_id, 10);
    const subjectId = Number.parseInt(req.body.subject_id, 10);

    if (!Number.isInteger(studentId) || studentId <= 0) {
      return res.status(400).json({ error: 'student_id must be a positive integer.' });
    }
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'subject_id must be a positive integer.' });
    }

    const [studentOk, subjectOk] = await Promise.all([
      studentExists(studentId),
      subjectExists(subjectId),
    ]);
    if (!studentOk) {
      return res.status(400).json({ error: 'Student does not exist.' });
    }
    if (!subjectOk) {
      return res.status(400).json({ error: 'Subject does not exist.' });
    }

    const enrollmentId = await createEnrollment({ student_id: studentId, subject_id: subjectId });
    return res.status(201).json({
      message: 'Enrollment created successfully.',
      id: enrollmentId,
    });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Student is already enrolled in this subject.' });
    }
    return res.status(500).json({ error: 'Failed to create enrollment.' });
  }
}

export async function deleteEnrollmentHandler(req, res) {
  try {
    const enrollmentId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(enrollmentId) || enrollmentId <= 0) {
      return res.status(400).json({ error: 'Enrollment id must be a positive integer.' });
    }

    const affectedRows = await deleteEnrollmentById(enrollmentId);
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'Enrollment not found.' });
    }

    return res.json({ message: 'Enrollment removed successfully.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete enrollment.' });
  }
}
