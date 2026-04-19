import { getUserProfile, searchUsers } from '../services/users.service.js';

export async function searchUsersHandler(req, res) {
  try {
    const { search } = req.query;
    const users = await searchUsers(search, req.user.id);
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to search users.' });
  }
}

export async function getUserProfileHandler(req, res) {
  try {
    const userId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(userId) || userId <= 0) {
      return res.status(400).json({ error: 'User id must be a positive integer.' });
    }

    const profile = await getUserProfile(userId, req.user.id);
    if (!profile) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json(profile);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch user profile.' });
  }
}
