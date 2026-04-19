import { Router } from 'express';
import db from '../config/db.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

// GET /api/marketplace — list products with seller info (JOIN)
router.get('/', authenticate, async (req, res) => {
  try {
    const { category, search } = req.query;
    let sql = `
      SELECT p.*, u.name AS seller_name, u.department AS seller_department, u.phone_number AS seller_phone
      FROM products p
      JOIN users u ON p.user_id = u.id
      WHERE p.available = true
    `;
    const params = [];
    if (category && category !== 'All') { sql += ' AND p.category = ?'; params.push(category); }
    if (search) { sql += ' AND (p.title LIKE ? OR p.description LIKE ?)'; params.push(`%${search}%`, `%${search}%`); }
    sql += ' ORDER BY p.created_at DESC';

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch products.' });
  }
});

// GET /api/marketplace/my-orders — list user's purchases AND sales
router.get('/my-orders', authenticate, async (req, res) => {
  try {
    const [purchases] = await db.query(`
      SELECT o.*, p.title AS product_title, p.price, u.name AS seller_name
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users u ON p.user_id = u.id
      WHERE o.buyer_id = ?
      ORDER BY o.created_at DESC
    `, [req.user.id]);

    const [sales] = await db.query(`
      SELECT o.*, p.title AS product_title, p.price, u.name AS buyer_name, u.email AS buyer_email
      FROM orders o
      JOIN products p ON o.product_id = p.id
      JOIN users u ON o.buyer_id = u.id
      WHERE p.user_id = ?
      ORDER BY o.created_at DESC
    `, [req.user.id]);

    res.json({ purchases, sales });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch orders.' });
  }
});

// POST /api/marketplace — list a product
router.post('/', authenticate, async (req, res) => {
  try {
    const { title, description, price, category, condition, image_url } = req.body;
    const [result] = await db.query(
      'INSERT INTO products (user_id, title, description, price, category, `condition`, image_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [req.user.id, title, description || '', parseFloat(price), category || 'Other', condition || 'good', image_url || '']
    );
    res.status(201).json({ message: 'Product listed!', id: result.insertId });
  } catch (err) {
    res.status(500).json({ error: 'Failed to list product.' });
  }
});

// PUT /api/marketplace/:id/sold — mark product as sold (seller only)
router.put('/:id/sold', authenticate, async (req, res) => {
  try {
    const productId = req.params.id;

    // Verify user is the seller
    const [products] = await db.query('SELECT user_id FROM products WHERE id = ?', [productId]);
    if (products.length === 0) return res.status(404).json({ error: 'Product not found.' });
    if (products[0].user_id !== req.user.id) return res.status(403).json({ error: 'Only the seller can mark this as sold.' });

    await db.query('UPDATE products SET available = false WHERE id = ?', [productId]);
    res.json({ message: 'Product marked as sold!' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to update product status.' });
  }
});

// DELETE /api/marketplace/:id — delete own product
router.delete('/:id', authenticate, async (req, res) => {
  try {
    await db.query('DELETE FROM products WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ message: 'Product deleted.' });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

export default router;
