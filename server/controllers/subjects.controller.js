import {
  createSubject,
  getSubjectById,
  listSubjects,
  teacherExists,
  teachersExist,
  updateSubjectTeachers,
} from '../services/subjects.service.js';

function parseTeacherIdsInput(body) {
  if (Array.isArray(body.teacher_ids)) {
    return body.teacher_ids;
  }
  if (body.teacher_id === null || body.teacher_id === undefined || body.teacher_id === '') {
    return [];
  }
  return [body.teacher_id];
}

export async function createSubjectHandler(req, res) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const code = typeof req.body.code === 'string' ? req.body.code.trim().toUpperCase() : '';
    const department =
      typeof req.body.department === 'string' ? req.body.department.trim() : null;
    const teacherIds = parseTeacherIdsInput(req.body);

    if (!name || name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Subject name must be between 2 and 100 characters.' });
    }
    if (!code || code.length < 2 || code.length > 20) {
      return res.status(400).json({ error: 'Subject code must be between 2 and 20 characters.' });
    }

    const hasValidTeachers = await teachersExist(teacherIds);
    if (!hasValidTeachers) {
      return res.status(400).json({ error: 'One or more assigned teachers do not exist or are not teachers.' });
    }

    const subject = await createSubject({
      name,
      code,
      teacher_ids: teacherIds,
      department,
    });
    return res.status(201).json({ message: 'Subject created successfully.', subject });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Subject code already exists.' });
    }
    return res.status(500).json({ error: 'Failed to create subject.' });
  }
}

export async function getSubjectsHandler(_req, res) {
  try {
    const subjects = await listSubjects();
    return res.json(subjects);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch subjects.' });
  }
}

export async function updateSubjectTeacherHandler(req, res) {
  try {
    const subjectId = Number.parseInt(req.params.id, 10);
    const teacherIds = parseTeacherIdsInput(req.body);

    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'Invalid subject id.' });
    }

    const hasValidTeachers = await teachersExist(teacherIds);
    if (!hasValidTeachers) {
      return res.status(400).json({ error: 'One or more assigned teachers do not exist or are not teachers.' });
    }

    const subject = await updateSubjectTeachers(subjectId, teacherIds);
    if (!subject) {
      return res.status(404).json({ error: 'Subject not found.' });
    }

    return res.json({
      message: teacherIds.length > 0 ? 'Teachers assigned successfully.' : 'Teachers removed successfully.',
      subject,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update subject teacher.' });
  }
}
