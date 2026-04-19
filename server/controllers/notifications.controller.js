import {
  listNotifications,
  markAllRead,
  markAsRead,
  createNotification,
  broadcastToRole,
} from '../services/notifications.service.js';

export async function getNotificationsHandler(req, res) {
  try {
    const data = await listNotifications(req.user.id);
    return res.json(data);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch notifications.' });
  }
}

export async function markAsReadHandler(req, res) {
  try {
    const id = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Notification id must be a positive integer.' });
    }

    const affected = await markAsRead(id, req.user.id);
    if (affected === 0) {
       return res.status(404).json({ error: 'Notification not found.' });
    }

    return res.json({ message: 'Marked as read.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to mark notification as read.' });
  }
}

export async function markAllReadHandler(req, res) {
  try {
    await markAllRead(req.user.id);
    return res.json({ message: 'All notifications marked as read.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to mark all as read.' });
  }
}

export async function createNotificationHandler(req, res) {
  try {
    const { user_id, title, message, type } = req.body;
    if (!user_id || !title || !message) {
      return res.status(400).json({ error: 'user_id, title, and message are required.' });
    }

    await createNotification({ user_id, title, message, type });
    return res.status(201).json({ message: 'Notification sent.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send notification.' });
  }
}

export async function broadcastNotificationHandler(req, res) {
  try {
    const { title, message, type, role } = req.body;
    if (!title || !message) {
      return res.status(400).json({ error: 'title and message are required.' });
    }

    const targetRole = role || 'student';
    const count = await broadcastToRole(targetRole, { title, message, type });
    return res.status(201).json({ message: `Broadcasted to ${count} users.`, count });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to broadcast notification.' });
  }
}
