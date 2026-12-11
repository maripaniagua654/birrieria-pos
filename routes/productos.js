import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

router.get('/', async (req, res) => {
  const [rows] = await pool.query(
    'SELECT * FROM producto WHERE activo = TRUE ORDER BY tipo, id_producto'
  );
  res.json(rows);
});

router.get('/categorias', async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM categoria ORDER BY id_categoria');
  res.json(rows);
});

router.post('/', async (req, res) => {
  const { nombre, precio, tipo, id_categoria, stock = 0 } = req.body;
  if (!nombre || precio == null || !tipo || !id_categoria) {
    return res.status(400).json({ error: 'Faltan campos: nombre, precio, tipo, id_categoria' });
  }
  if (!['comida', 'bebida'].includes(tipo)) {
    return res.status(400).json({ error: 'tipo debe ser "comida" o "bebida"' });
  }
  try {
    const [r] = await pool.query(
      'INSERT INTO producto (nombre, precio, tipo, id_categoria, stock) VALUES (?,?,?,?,?)',
      [nombre, precio, tipo, id_categoria, stock]
    );
    const [[prod]] = await pool.query('SELECT * FROM producto WHERE id_producto=?', [r.insertId]);
    res.status(201).json(prod);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.put('/:id/stock', async (req, res) => {
  const { stock } = req.body;
  await pool.query('UPDATE producto SET stock = ? WHERE id_producto = ?', [stock, req.params.id]);
  res.json({ ok: true });
});

router.put('/:id', async (req, res) => {
  const { nombre, precio, tipo, id_categoria, stock } = req.body;
  if (!nombre || precio == null || !tipo || !id_categoria) {
    return res.status(400).json({ error: 'Faltan campos: nombre, precio, tipo, id_categoria' });
  }
  if (!['comida', 'bebida'].includes(tipo)) {
    return res.status(400).json({ error: 'tipo debe ser "comida" o "bebida"' });
  }
  try {
    await pool.query(
      `UPDATE producto 
          SET nombre=?, precio=?, tipo=?, id_categoria=?, stock=?
        WHERE id_producto=?`,
      [nombre, precio, tipo, id_categoria, stock, req.params.id]
    );
    const [[prod]] = await pool.query('SELECT * FROM producto WHERE id_producto=?', [req.params.id]);
    res.json(prod);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const [[uso]] = await pool.query(
      `SELECT COUNT(*) AS n FROM detalle_orden d
        JOIN orden o ON o.id_orden = d.id_orden
       WHERE d.id_producto = ? AND o.estado = 'abierta'`,
      [req.params.id]
    );
    if (uso.n > 0) {
      return res.status(400).json({
        error: 'No se puede eliminar: el producto está en una orden abierta'
      });
    }
    await pool.query('UPDATE producto SET activo = FALSE WHERE id_producto = ?', [req.params.id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

export default router;