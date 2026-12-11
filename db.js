import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
dotenv.config();

export const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT || 3306, // <-- Aseguramos el puerto
  ssl: {
    rejectUnauthorized: false // <-- ESTO ES LO QUE FALTA PARA CLEVER CLOUD
  },
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true
});

export async function testConnection() {
  try {
    const conn = await pool.getConnection();
    console.log('✅ Conectado a MySQL:', process.env.DB_NAME);
    conn.release();
  } catch (error) {
    console.error('❌ Error de conexión a MySQL:', error.message);
  }
}
