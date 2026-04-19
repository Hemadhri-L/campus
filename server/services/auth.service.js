import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import db from '../config/db.js';
import { ENV } from '../config/env.js';
import { JWT_ALGORITHM } from '../constants/auth.js';

export async function findUserByEmail(email) {
  const [rows] = await db.query(
    'SELECT id, name, email, password, role, phone_number, is_email_verified, created_at FROM users WHERE email = ?',
    [email]
  );
  return rows[0] || null;
}

export function signAccessToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email },
    ENV.JWT_SECRET,
    { algorithm: JWT_ALGORITHM, expiresIn: ENV.JWT_EXPIRY }
  );
}

export async function createUser({ name, email, password, role, phone_number }) {
  const hashedPassword = await bcrypt.hash(password, 10);
  const [result] = await db.query(
    'INSERT INTO users (name, email, password, role, phone_number) VALUES (?, ?, ?, ?, ?)',
    [name, email, hashedPassword, role, phone_number]
  );

  const [rows] = await db.query(
    'SELECT id, name, email, role, phone_number, created_at FROM users WHERE id = ?',
    [result.insertId]
  );
  return rows[0];
}

export async function verifyUserPassword(email, plainPassword) {
  const user = await findUserByEmail(email);
  if (!user) {
    return null;
  }

  const isMatch = await bcrypt.compare(plainPassword, user.password);
  if (!isMatch) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone_number: user.phone_number,
    created_at: user.created_at,
  };
}

export async function getUserById(id) {
  const [rows] = await db.query(
    'SELECT id, name, email, role, phone_number, department, year, bio, avatar_url, created_at FROM users WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

export async function updateUser(id, updates) {
  const fields = [];
  const params = [];

  if (updates.name !== undefined) {
    fields.push('name = ?');
    params.push(updates.name);
  }
  if (updates.department !== undefined) {
    fields.push('department = ?');
    params.push(updates.department);
  }
  if (updates.year !== undefined) {
    fields.push('year = ?');
    params.push(updates.year);
  }
  if (updates.bio !== undefined) {
    fields.push('bio = ?');
    params.push(updates.bio);
  }
  if (updates.phone_number !== undefined) {
    fields.push('phone_number = ?');
    params.push(updates.phone_number);
  }

  if (fields.length === 0) return getUserById(id);

  params.push(id);
  await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, params);

  return getUserById(id);
}
