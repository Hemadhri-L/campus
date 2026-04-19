import fs from 'fs';
import path from 'path';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function resetDB() {
  console.log('Connecting to MySQL...');
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'password',
    multipleStatements: true
  });

  try {
    console.log('Dropping and creating database...');
    await pool.query('DROP DATABASE IF EXISTS smart_campus');
    await pool.query('CREATE DATABASE smart_campus');
    await pool.query('USE smart_campus');

    console.log('Reading schema.sql...');
    const schemaSql = fs.readFileSync(path.join(__dirname, 'sql', 'schema.sql'), 'utf8');
    await pool.query(schemaSql);
    console.log('Schema created.');

    console.log('Reading seed.sql...');
    const seedSql = fs.readFileSync(path.join(__dirname, 'sql', 'seed.sql'), 'utf8');
    await pool.query(seedSql);
    console.log('Database seeded.');

    console.log('Success!');
  } catch (err) {
    console.error('Error resetting DB:', err);
  } finally {
    pool.end();
  }
}

resetDB();
