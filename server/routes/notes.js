import { Router } from 'express';
import db from '../config/db.js';
import { authenticateToken } from '../middleware/authenticateToken.js';
import { upload } from '../middleware/upload.js';
import { subjectBelongsToTeacher } from '../services/attendance.service.js';

const router = Router();

// GET /api/notes — list notes with uploader and subject info (JOIN)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const { subject_id, search } = req.query;
    let sql = `
      SELECT n.*, u.name AS uploader_name, s.name AS subject_name, s.code AS subject_code
      FROM notes n
      JOIN users u ON n.uploader_id = u.id
      LEFT JOIN subjects s ON n.subject_id = s.id
    `;
    const conditions = [];
    const params = [];
    if (subject_id) { conditions.push('n.subject_id = ?'); params.push(subject_id); }
    if (search) { conditions.push('(n.title LIKE ? OR n.description LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
    if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ');
    sql += ' ORDER BY n.created_at DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch notes.' });
  }
});

// POST /api/notes
router.post('/', authenticateToken, upload.single('note_file'), async (req, res) => {
  try {
    // Only teachers and admins can upload notes
    if (req.user.role !== 'teacher' && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Only teachers and admins can upload notes.' });
    }

    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : '';
    const subjectId = Number.parseInt(req.body.subject_id, 10);
    const fileUrl = typeof req.body.file_url === 'string' ? req.body.file_url.trim() : '';
    const fileType = typeof req.body.file_type === 'string' ? req.body.file_type.trim() : 'pdf';

    if (!title) {
      return res.status(400).json({ error: 'Title is required.' });
    }
    if (!Number.isInteger(subjectId) || subjectId <= 0) {
      return res.status(400).json({ error: 'A valid subject is required.' });
    }
    if (req.user.role === 'teacher') {
      const allowed = await subjectBelongsToTeacher(subjectId, req.user.id);
      if (!allowed) {
        return res.status(403).json({ error: 'You can only upload notes for subjects assigned to you.' });
      }
    }
    
    // Prioritize uploaded file path
    let finalFileUrl = fileUrl;
    if (req.file) {
      finalFileUrl = `/uploads/notes/${req.file.filename}`;
    }

    if (!finalFileUrl) {
      return res.status(400).json({ error: 'Please upload a PDF or provide a URL.' });
    }

    const [result] = await db.query(
      'INSERT INTO notes (uploader_id, subject_id, title, description, file_url, file_type) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, subjectId, title, description, finalFileUrl, fileType || 'pdf']
    );
    res.status(201).json({ message: 'Notes uploaded!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to upload notes.' });
  }
});

// DELETE /api/notes/:id — delete own note
router.delete('/:id', authenticateToken, async (req, res) => {
  try {
    // Admins can delete any note, teachers/students only their own
    let sql = 'DELETE FROM notes WHERE id = ?';
    const params = [req.params.id];
    
    if (req.user.role !== 'admin') {
      sql += ' AND uploader_id = ?';
      params.push(req.user.id);
    }

    const [result] = await db.query(sql, params);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Note not found or cannot be deleted.' });
    }
    res.json({ message: 'Note deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

export default router;
