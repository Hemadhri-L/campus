import db from '../config/db.js';

export async function createProduct({ user_id, title, description, price, image_url, category }) {
  const [result] = await db.query(
    'INSERT INTO products (user_id, title, description, price, image_url, category) VALUES (?, ?, ?, ?, ?, ?)',
    [user_id, title, description, price, image_url, category || 'Other']
  );
  return result.insertId;
}

export async function listProducts() {
  const [rows] = await db.query(
    `SELECT p.id, p.user_id, p.title, p.description, p.price, p.image_url, p.category, p.created_at,
            u.name AS seller_name, u.email AS seller_email, u.phone_number AS seller_phone
     FROM products p
     JOIN users u ON u.id = p.user_id
     ORDER BY p.created_at DESC`
  );
  return rows;
}

export async function getProductById(productId) {
  const [rows] = await db.query(
    `SELECT p.id, p.user_id, p.title, p.description, p.price, p.image_url, p.category, p.created_at,
            u.name AS seller_name, u.email AS seller_email, u.phone_number AS seller_phone
     FROM products p
     JOIN users u ON u.id = p.user_id
     WHERE p.id = ?`,
    [productId]
  );
  return rows[0] || null;
}
