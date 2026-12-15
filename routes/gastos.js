import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

// Gastos pendientes de corte (pagados pero no cortados)
router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM gasto WHERE id_corte IS NULL AND pagado = TRUE ORDER BY id_gasto DESC'
  );
  res.json(rows);
});

// Gastos por pagar (a crédito)
router.get('/por-pagar', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM gasto WHERE pagado = FALSE ORDER BY id_gasto DESC'
  );
  res.json(rows);
});

// 🔥 Resumen de gastos agrupados por día
router.get('/por-dia', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT DATE(fecha) AS dia,
           COUNT(*) AS num_gastos,
           SUM(monto) AS total
      FROM gasto
     GROUP BY DATE(fecha)
     ORDER BY dia DESC
     LIMIT 60
  `);
  res.json(rows);
});

// Historial completo (opcional, lo dejamos por si acaso)
router.get('/historial', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT g.id_gasto, g.descripcion, g.monto, g.fecha, g.id_corte,
           g.pagado, g.fecha_pago, c.fecha_cierre
      FROM gasto g
      LEFT JOIN corte_caja c ON c.id_corte = g.id_corte
     ORDER BY g.id_gasto DESC
     LIMIT 200
  `);
  res.json(rows);
});

// Registrar gasto
router.post('/', async (req, res) => {
  const { descripcion, monto, pagado = true } = req.body;
  if (!descripcion || !monto) {
    return res.status(400).json({ error: 'Descripción y monto son obligatorios' });
  }
  try {
    const [r] = await pool.query(
      'INSERT INTO gasto (descripcion, monto, pagado, fecha_pago) VALUES (?, ?, ?, ?)',
      [descripcion, monto, pagado, pagado ? new Date() : null]
    );
    res.status(201).json({ ok: true, id_gasto: r.insertId });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// Marcar un gasto por pagar como pagado
router.put('/:id/pagar', async (req, res) => {
  try {
    await pool.query(
      'UPDATE gasto SET pagado = TRUE, fecha_pago = NOW() WHERE id_gasto = ?',
      [req.params.id]
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;
