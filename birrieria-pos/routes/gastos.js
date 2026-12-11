import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

// Obtener todos los gastos (no asignados a un corte todavía)
router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM gasto WHERE id_corte IS NULL ORDER BY id_gasto DESC'
  );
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