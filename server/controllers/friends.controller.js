import {
  acceptFriendRequestAndCreateFriendship,
  areFriends,
  createFriendRequest,
  getFriendRequestBetweenUsers,
  getFriendRequestById,
  listFriendsData,
  rejectFriendRequest,
} from '../services/friends.service.js';

export async function getFriendsHandler(req, res) {
  try {
    const data = await listFriendsData(req.user.id);
    return res.json(data);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch friends.' });
  }
}

export async function sendFriendRequestHandler(req, res) {
  try {
    const receiverId = Number.parseInt(req.body.receiver_id, 10);
    if (!Number.isInteger(receiverId) || receiverId <= 0) {
      return res.status(400).json({ error: 'receiver_id must be a positive integer.' });
    }
    if (receiverId === req.user.id) {
      return res.status(400).json({ error: 'Cannot send friend request to yourself.' });
    }

    const isFriend = await areFriends(req.user.id, receiverId);
    if (isFriend) {
      return res.status(409).json({ error: 'Users are already friends.' });
    }

    const existingRequest = await getFriendRequestBetweenUsers(req.user.id, receiverId);
    if (existingRequest && existingRequest.status === 'pending') {
      return res.status(409).json({ error: 'Friend request already pending between users.' });
    }

    await createFriendRequest(req.user.id, receiverId);
    return res.status(201).json({ message: 'Friend request sent successfully.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to send friend request.' });
  }
}

export async function respondFriendRequestHandler(req, res) {
  try {
    const requestId = Number.parseInt(req.body.request_id, 10);
    const action = typeof req.body.action === 'string' ? req.body.action.trim().toLowerCase() : '';

    if (!Number.isInteger(requestId) || requestId <= 0) {
      return res.status(400).json({ error: 'request_id must be a positive integer.' });
    }
    if (!['accept', 'reject'].includes(action)) {
      return res.status(400).json({ error: "action must be 'accept' or 'reject'." });
    }

    const request = await getFriendRequestById(requestId);
    if (!request) {
      return res.status(404).json({ error: 'Friend request not found.' });
    }
    if (request.receiver_id !== req.user.id) {
      return res.status(403).json({ error: 'Only the receiver can respond to this request.' });
    }
    if (request.status !== 'pending') {
      return res.status(400).json({ error: 'Friend request is already processed.' });
    }

    if (action === 'reject') {
      await rejectFriendRequest(requestId);
      return res.json({ message: 'Friend request rejected.' });
    }

    await acceptFriendRequestAndCreateFriendship(requestId, request.sender_id, request.receiver_id);
    return res.json({ message: 'Friend request accepted.' });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Friendship already exists.' });
    }
    return res.status(500).json({ error: 'Failed to process friend request.' });
  }
}
