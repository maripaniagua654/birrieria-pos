import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

// Obtener el historial de carne
router.get('/', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM control_carne ORDER BY id_control DESC LIMIT 30');
  res.json(rows);
});

// Guardar un nuevo registro de carne
router.post('/', async (req, res) => {
  const { kilos_iniciales, kilos_finales } = req.body;
  if (kilos_iniciales == null || kilos_finales == null) {
    return res.status(400).json({ error: 'Debes ingresar los kilos iniciales y finales' });
  }
  
  // Calculamos la diferencia automáticamente
  const diferencia = kilos_iniciales - kilos_finales;

  try {
    const [r] = await pool.query(
      'INSERT INTO control_carne (kilos_iniciales, kilos_finales, diferencia) VALUES (?, ?, ?)',
      [kilos_iniciales, kilos_finales, diferencia]
    );
    res.status(201).json({ ok: true, id_control: r.insertId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
