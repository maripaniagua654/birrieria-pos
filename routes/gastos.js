import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

// Gastos PENDIENTES (para la pantalla de Gastos actual)
router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM gasto WHERE id_corte IS NULL ORDER BY id_gasto DESC'
  );
  res.json(rows);
});

// 🔥 NUEVO: Historial COMPLETO de gastos (incluye los ya cortados)
router.get('/historial', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT g.id_gasto, g.descripcion, g.monto, g.fecha, g.id_corte,
           c.fecha_cierre
      FROM gasto g
      LEFT JOIN corte_caja c ON c.id_corte = g.id_corte
     ORDER BY g.id_gasto DESC
     LIMIT 200
  `);
  res.json(rows);
});

// Registrar un nuevo gasto
router.post('/', async (req, res) => {
  const { descripcion, monto } = req.body;
  if (!descripcion || !monto) {
    return res.status(400).json({ error: 'Descripción y monto son obligatorios' });
  }
  try {
    const [r] = await pool.query(
      'INSERT INTO gasto (descripcion, monto) VALUES (?, ?)',
      [descripcion, monto]
    );
    res.status(201).json({ ok: true, id_gasto: r.insertId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
