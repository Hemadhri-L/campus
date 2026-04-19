import { areFriends } from '../services/friends.service.js';
import {
  createMessage,
  listConversationUsers,
  listMessagesBetweenUsers,
  productExists,
  deleteConversation,
} from '../services/messages.service.js';

function isValidMessageText(value) {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 2000;
}

export async function getConversationUsersHandler(req, res) {
  try {
    const users = await listConversationUsers(req.user.id);
    return res.json(users);
  } catch (error) {
    console.error('[getConversationUsersHandler]', error);
    return res.status(500).json({ error: 'Failed to fetch conversation users.' });
  }
}

export async function getMessagesHandler(req, res) {
  try {
    const otherUserId = Number.parseInt(req.query.user_id, 10);
    const productIdRaw = req.query.product_id;
    const productId =
      productIdRaw === undefined || productIdRaw === null || productIdRaw === ''
        ? null
        : Number.parseInt(productIdRaw, 10);

    if (!Number.isInteger(otherUserId) || otherUserId <= 0) {
      return res.status(400).json({ error: 'user_id query parameter must be a positive integer.' });
    }
    if (productId !== null && (!Number.isInteger(productId) || productId <= 0)) {
      return res.status(400).json({ error: 'product_id must be a positive integer when provided.' });
    }

    console.log(`[getMessagesHandler] user=${req.user.id} other=${otherUserId} product=${productId}`);

    const messages = await listMessagesBetweenUsers(req.user.id, otherUserId, productId);
    return res.json(messages);
  } catch (error) {
    console.error('[getMessagesHandler]', error);
    return res.status(500).json({ error: 'Failed to fetch messages.' });
  }
}

export async function sendMessageHandler(req, res) {
  try {
    // ── Parse inputs ──────────────────────────────────────────────
    const receiverId = Number.parseInt(req.body.receiver_id, 10);
    const productIdRaw = req.body.product_id;
    const productId =
      productIdRaw === undefined || productIdRaw === null || productIdRaw === ''
        ? null
        : Number.parseInt(productIdRaw, 10);
    const message = req.body.message;
    const senderId = req.user.id;

    // ── Debug log (always) ────────────────────────────────────────
    console.log('=== [sendMessageHandler] ===');
    console.log({ senderId, receiverId, productId, productIdRaw });

    // ── Basic validation ──────────────────────────────────────────
    if (!Number.isInteger(receiverId) || receiverId <= 0) {
      return res.status(400).json({ error: 'receiver_id must be a positive integer.' });
    }
    if (receiverId === senderId) {
      return res.status(400).json({ error: 'Cannot send message to yourself.' });
    }
    if (!isValidMessageText(message)) {
      return res.status(400).json({ error: 'message must be between 1 and 2000 characters.' });
    }
    if (productId !== null && (!Number.isInteger(productId) || productId <= 0)) {
      return res.status(400).json({ error: 'product_id must be a positive integer when provided.' });
    }

    // ── Authorization logic ───────────────────────────────────────
    const hasProductContext = productId !== null && productId !== undefined;

    if (hasProductContext) {
      // ── PRODUCT CHAT: skip friend check entirely ──────────────
      // Just verify the product actually exists to prevent phantom chats
      const exists = await productExists(productId);
      if (!exists) {
        return res.status(404).json({ error: 'Product not found.' });
      }
      console.log(`[sendMessageHandler] Product context detected (product_id=${productId}). Skipping friend check.`);
    } else {
      // ── NORMAL CHAT: enforce friendship ──────────────────────
      console.log(`[sendMessageHandler] No product context. Checking friendship between ${senderId} and ${receiverId}`);
      const isFriend = await areFriends(senderId, receiverId);
      if (!isFriend) {
        console.log(`[sendMessageHandler] BLOCKED — not friends.`);
        return res.status(403).json({ error: 'Normal chat is allowed only between friends.' });
      }
      console.log(`[sendMessageHandler] Friends confirmed. Allowing message.`);
    }

    // ── Insert message ────────────────────────────────────────────
    const saved = await createMessage({
      sender_id: senderId,
      receiver_id: receiverId,
      product_id: productId,
      message: message.trim(),
    });

    console.log(`[sendMessageHandler] Message saved:`, saved);
    return res.status(201).json(saved);

  } catch (error) {
    console.error('[sendMessageHandler] ERROR:', error);
    return res.status(500).json({ error: 'Failed to send message.' });
  }
}

export async function deleteConversationHandler(req, res) {
  try {
    const otherUserId = Number.parseInt(req.params.user_id, 10);

    if (!Number.isInteger(otherUserId) || otherUserId <= 0) {
      return res.status(400).json({ error: 'user_id must be a positive integer.' });
    }

    if (otherUserId === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete conversation with yourself.' });
    }

    console.log(`[deleteConversationHandler] Deleting conversation between ${req.user.id} and ${otherUserId}`);

    await deleteConversation(req.user.id, otherUserId);

    return res.status(200).json({ message: 'Conversation deleted successfully.' });

  } catch (error) {
    console.error('[deleteConversationHandler] ERROR:', error);
    return res.status(500).json({ error: 'Failed to delete conversation.' });
  }
}