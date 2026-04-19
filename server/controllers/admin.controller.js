import {
  deleteProductById,
  deleteUserById,
  listProductsForModeration,
  listStudents,
  listUsers,
  getSystemStats,
  updateUserRole,
} from '../services/admin.service.js';

function parsePositiveInt(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function getUsersHandler(_req, res) {
  try {
    const users = await listUsers();
    return res.json(users);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch users.' });
  }
}

export async function deleteUserHandler(req, res) {
  try {
    const userId = parsePositiveInt(req.params.id);
    if (!userId) {
      return res.status(400).json({ error: 'User id must be a positive integer.' });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Admin cannot delete own account.' });
    }

    const affectedRows = await deleteUserById(userId);
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({ message: 'User deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete user.' });
  }
}

export async function updateUserRoleHandler(req, res) {
  try {
    const userId = parsePositiveInt(req.params.id);
    const nextRole = typeof req.body.role === 'string' ? req.body.role.trim() : '';

    if (!userId) {
      return res.status(400).json({ error: 'User id must be a positive integer.' });
    }
    if (!['student', 'teacher'].includes(nextRole)) {
      return res.status(400).json({ error: 'Role must be either student or teacher.' });
    }
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'Admin cannot change their own role.' });
    }

    const users = await listUsers();
    const targetUser = users.find((user) => user.id === userId);
    if (!targetUser) {
      return res.status(404).json({ error: 'User not found.' });
    }
    if (targetUser.role === 'admin') {
      return res.status(400).json({ error: 'Admin roles cannot be changed here.' });
    }

    const updatedUser = await updateUserRole(userId, nextRole);
    return res.json({
      message: `Role updated to ${nextRole}.`,
      user: updatedUser,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to update user role.' });
  }
}

export async function getProductsModerationHandler(_req, res) {
  try {
    const products = await listProductsForModeration();
    return res.json(products);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch products.' });
  }
}

export async function deleteProductModerationHandler(req, res) {
  try {
    const productId = parsePositiveInt(req.params.id);
    if (!productId) {
      return res.status(400).json({ error: 'Product id must be a positive integer.' });
    }

    const affectedRows = await deleteProductById(productId);
    if (affectedRows === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    return res.json({ message: 'Product deleted successfully.' });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to delete product.' });
  }
}

export async function getStudentsHandler(_req, res) {
  try {
    const students = await listStudents();
    return res.json(students);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch students.' });
  }
}

export async function getStatsHandler(_req, res) {
  try {
    const stats = await getSystemStats();
    return res.json(stats);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch system stats.' });
  }
}
