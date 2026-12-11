import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

export async function testConnection() {
  const conn = await pool.getConnection();
  console.log('✅ Conectado a MySQL:', process.env.DB_NAME);
  conn.release();
}