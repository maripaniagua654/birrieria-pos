import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

router.get('/', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM mesa ORDER BY numero');
  res.json(rows);
});

router.put('/:numero/estado', async (req, res) => {
  const { estado } = req.body;
  await pool.query('UPDATE mesa SET estado = ? WHERE numero = ?', [estado, req.params.numero]);
  res.json({ ok: true });
});

export default router;