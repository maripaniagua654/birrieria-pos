import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

async function getOrdenCompleta(id) {
  const [[orden]] = await pool.query('SELECT * FROM orden WHERE id_orden = ?', [id]);
  if (!orden) return null;
  const [[{ mesa }]] = await pool.query('SELECT numero AS mesa FROM mesa WHERE id_mesa=?', [orden.id_mesa]);
  const [items] = await pool.query(
    `SELECT d.id_detalle, d.id_producto, p.nombre, d.cantidad,
            d.precio_unitario, d.subtotal
       FROM detalle_orden d
       JOIN producto p ON p.id_producto = d.id_producto
      WHERE d.id_orden = ?`,
    [id]
  );
  return { ...orden, mesa, items };
}

async function recalcularTotal(conn, idOrden) {
  const [[r]] = await conn.query(
    'SELECT COALESCE(SUM(cantidad * precio_unitario),0) AS t FROM detalle_orden WHERE id_orden=?',
    [idOrden]
  );
  await conn.query('UPDATE orden SET total=? WHERE id_orden=?', [r.t, idOrden]);
  return r.t;
}

router.post('/abrir', async (req, res) => {
  const { mesa } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [existe] = await conn.query(
      "SELECT * FROM orden WHERE id_mesa = (SELECT id_mesa FROM mesa WHERE numero=?) AND estado='abierta'",
      [mesa]
    );
    let idOrden;
    if (existe.length) {
      idOrden = existe[0].id_orden;
    } else {
      const [[m]] = await conn.query('SELECT id_mesa FROM mesa WHERE numero = ?', [mesa]);
      if (!m) throw new Error('Mesa no existe');
      const [ins] = await conn.query(
        'INSERT INTO orden (id_mesa, estado, total) VALUES (?, "abierta", 0)',
        [m.id_mesa]
      );
      idOrden = ins.insertId;
      await conn.query('UPDATE mesa SET estado="ocupada" WHERE id_mesa=?', [m.id_mesa]);
    }
    await conn.commit();
    res.json(await getOrdenCompleta(idOrden));
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally { conn.release(); }
});

router.post('/:id/items', async (req, res) => {
  const { id_producto, cantidad = 1 } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[prod]] = await conn.query('SELECT * FROM producto WHERE id_producto=?', [id_producto]);
    if (!prod) throw new Error('Producto no existe');
    if (prod.stock < cantidad) throw new Error('Stock insuficiente');
    const [existe] = await conn.query(
      'SELECT * FROM detalle_orden WHERE id_orden=? AND id_producto=?',
      [req.params.id, id_producto]
    );
    if (existe.length) {
      await conn.query('UPDATE detalle_orden SET cantidad = cantidad + ? WHERE id_detalle=?',
        [cantidad, existe[0].id_detalle]);
    } else {
      await conn.query('INSERT INTO detalle_orden (id_orden, id_producto, cantidad, precio_unitario) VALUES (?,?,?,?)',
        [req.params.id, id_producto, cantidad, prod.precio]);
    }
    await conn.query('UPDATE producto SET stock = stock - ? WHERE id_producto=?', [cantidad, id_producto]);
    await recalcularTotal(conn, req.params.id);
    await conn.commit();
    res.json(await getOrdenCompleta(req.params.id));
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally { conn.release(); }
});

router.put('/:id/items/:idDetalle', async (req, res) => {
  const { cantidad } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[det]] = await conn.query('SELECT * FROM detalle_orden WHERE id_detalle=?', [req.params.idDetalle]);
    if (!det) throw new Error('Detalle no existe');
    const diff = cantidad - det.cantidad;
    if (diff > 0) {
      const [[prod]] = await conn.query('SELECT stock FROM producto WHERE id_producto=?', [det.id_producto]);
      if (prod.stock < diff) throw new Error('Stock insuficiente');
      await conn.query('UPDATE producto SET stock = stock - ? WHERE id_producto=?', [diff, det.id_producto]);
    } else if (diff < 0) {
      await conn.query('UPDATE producto SET stock = stock + ? WHERE id_producto=?', [-diff, det.id_producto]);
    }
    if (cantidad <= 0) {
      await conn.query('DELETE FROM detalle_orden WHERE id_detalle=?', [req.params.idDetalle]);
    } else {
      await conn.query('UPDATE detalle_orden SET cantidad=? WHERE id_detalle=?', [cantidad, req.params.idDetalle]);
    }
    await recalcularTotal(conn, req.params.id);
    await conn.commit();
    res.json(await getOrdenCompleta(req.params.id));
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally { conn.release(); }
});

router.put('/:id/pagar', async (req, res) => {
  const { metodo_pago } = req.body;
  if (!['efectivo', 'transferencia'].includes(metodo_pago)) {
    return res.status(400).json({ error: 'metodo_pago debe ser "efectivo" o "transferencia"' });
  }
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await recalcularTotal(conn, req.params.id);
    await conn.query(
      "UPDATE orden SET estado='pagada', metodo_pago=?, fecha_pago=NOW() WHERE id_orden=?",
      [metodo_pago, req.params.id]
    );
    await conn.query(
      'UPDATE mesa m JOIN orden o ON o.id_mesa=m.id_mesa SET m.estado="libre" WHERE o.id_orden=?',
      [req.params.id]
    );
    await conn.commit();
    const [[o]] = await pool.query('SELECT * FROM orden WHERE id_orden=?', [req.params.id]);
    res.json(o);
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally { conn.release(); }
});

/* ---------- Dejar orden como PENDIENTE DE PAGO ---------- */
router.put('/:id/pendiente', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await recalcularTotal(conn, req.params.id);
    await conn.query(
      "UPDATE orden SET estado='pendiente_pago' WHERE id_orden=?",
      [req.params.id]
    );
    await conn.query(
      'UPDATE mesa m JOIN orden o ON o.id_mesa=m.id_mesa SET m.estado="libre" WHERE o.id_orden=?',
      [req.params.id]
    );
    await conn.commit();
    const [[o]] = await pool.query('SELECT * FROM orden WHERE id_orden=?', [req.params.id]);
    res.json(o);
  } catch (e) {
    await conn.rollback();
    res.status(400).json({ error: e.message });
  } finally { conn.release(); }
});

/* ---------- Cobrar una orden pendiente ---------- */
router.put('/:id/cobrar-pendiente', async (req, res) => {
  const { metodo_pago } = req.body;
  if (!['efectivo', 'transferencia'].includes(metodo_pago)) {
    return res.status(400).json({ error: 'metodo_pago debe ser "efectivo" o "transferencia"' });
  }
  try {
    await pool.query(
      "UPDATE orden SET estado='pagada', metodo_pago=?, fecha_pago=NOW() WHERE id_orden=? AND estado='pendiente_pago'",
      [metodo_pago, req.params.id]
    );
    const [[o]] = await pool.query('SELECT * FROM orden WHERE id_orden=?', [req.params.id]);
    res.json(o);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

/* ---------- Todas las órdenes pendientes de pago ---------- */
router.get('/por-pagar', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT o.id_orden, o.fecha, o.total, o.estado, m.numero AS mesa
      FROM orden o JOIN mesa m ON m.id_mesa=o.id_mesa
     WHERE o.estado = 'pendiente_pago'
     ORDER BY o.id_orden DESC
  `);
  res.json(rows);
});

/* ---------- Resumen de ventas agrupado por día ---------- */
router.get('/por-dia', async (req, res) => {
  const [rows] = await pool.query(`
    SELECT DATE(o.fecha) AS dia,
           COUNT(*) AS num_ordenes,
           SUM(CASE WHEN o.metodo_pago = 'efectivo' THEN o.total ELSE 0 END) AS efectivo,
           SUM(CASE WHEN o.metodo_pago = 'transferencia' THEN o.total ELSE 0 END) AS transferencia,
           SUM(o.total) AS total
      FROM orden o
     WHERE o.estado = 'pagada'
     GROUP BY DATE(o.fecha)
     ORDER BY dia DESC
     LIMIT 60
  `);
  res.json(rows);
});

router.get('/mesa/:numero', async (req, res) => {
  const [[o]] = await pool.query(
    `SELECT o.* FROM orden o JOIN mesa m ON m.id_mesa=o.id_mesa
      WHERE m.numero=? AND o.estado='abierta'`,
    [req.params.numero]
  );
  if (!o) return res.json({ total: 0, items: [] });
  res.json(await getOrdenCompleta(o.id_orden));
});

router.get('/', async (req, res) => {
  const q = (req.query.q || '').trim();
  const dia = (req.query.dia || '').trim();

  let sql = `
    SELECT o.id_orden, o.fecha, o.estado, o.total, o.metodo_pago, o.fecha_pago, m.numero AS mesa
      FROM orden o JOIN mesa m ON m.id_mesa=o.id_mesa
     WHERE 1=1
  `;
  const params = [];

  if (dia) {
    sql += ' AND DATE(o.fecha) = ?';
    params.push(dia);
  }

  if (q) {
    sql += ` AND (
      CAST(o.id_orden AS CHAR) LIKE ?
      OR CAST(m.numero AS CHAR) LIKE ?
      OR o.estado LIKE ?
      OR o.metodo_pago LIKE ?
      OR o.id_orden IN (
        SELECT d.id_orden FROM detalle_orden d
        JOIN producto p ON p.id_producto=d.id_producto
        WHERE p.nombre LIKE ?)
    )`;
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }

  sql += ' ORDER BY o.id_orden DESC LIMIT 200';
  const [rows] = await pool.query(sql, params);
  res.json(rows);
});

router.get('/:id', async (req, res) => {
  const o = await getOrdenCompleta(req.params.id);
  if (!o) return res.status(404).json({ error: 'No existe' });
  res.json(o);
});

export default router;
