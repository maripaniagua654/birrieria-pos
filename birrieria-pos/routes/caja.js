import { Router } from 'express';
import { pool } from '../db.js';
const router = Router();

// Endpoint para guardar el fondo en memoria (o en BD si prefieres, aquí lo hacemos volátil por simplicidad en el corte)
let fondoActual = 0;

router.post('/fondo', (req, res) => {
  fondoActual = Number(req.body.fondo) || 0;
  res.json({ ok: true, fondo: fondoActual });
});

router.get('/', async (req, res) => {
  const [cortes] = await pool.query('SELECT * FROM corte_caja ORDER BY id_corte DESC');
  const [pendientes] = await pool.query(
    `SELECT o.id_orden, o.fecha, o.total, o.metodo_pago, m.numero AS mesa
       FROM orden o JOIN mesa m ON m.id_mesa=o.id_mesa
      WHERE o.estado='pagada' AND o.id_orden NOT IN (
          SELECT o2.id_orden FROM orden o2 JOIN corte_caja c ON o2.fecha_pago <= c.fecha_cierre WHERE c.fecha_cierre IS NOT NULL)`
  );
  const [gastos] = await pool.query('SELECT * FROM gasto WHERE id_corte IS NULL ORDER BY id_gasto DESC');
  const totalGastos = gastos.reduce((s, g) => s + Number(g.monto), 0);
  const efectivo = pendientes.filter(p => p.metodo_pago === 'efectivo').reduce((s, p) => s + Number(p.total), 0);
  const transferencia = pendientes.filter(p => p.metodo_pago === 'transferencia').reduce((s, p) => s + Number(p.total), 0);
  const ventasTotales = efectivo + transferencia;
  const efectivoNeto = fondoActual + efectivo - totalGastos; 

  res.json({ 
    cortes, pendientes, gastos, fondoActual,
    resumen: { fondoInicial: fondoActual, efectivo, transferencia, ventasTotales, totalGastos, efectivoNeto } 
  });
});

router.post('/corte', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [pendientes] = await conn.query(
      `SELECT o.id_orden, o.total, o.metodo_pago FROM orden o
        WHERE o.estado='pagada' AND o.id_orden NOT IN (
            SELECT o2.id_orden FROM orden o2 JOIN corte_caja c ON o2.fecha_pago <= c.fecha_cierre WHERE c.fecha_cierre IS NOT NULL)`
    );
    const [gastos] = await conn.query('SELECT id_gasto, monto FROM gasto WHERE id_corte IS NULL');

    if (!pendientes.length && !gastos.length) {
      await conn.rollback();
      return res.status(400).json({ error: 'No hay órdenes ni gastos pendientes' });
    }

    const totalEfectivo = pendientes.filter(p => p.metodo_pago === 'efectivo').reduce((s, o) => s + Number(o.total), 0);
    const totalTransfer = pendientes.filter(p => p.metodo_pago === 'transferencia').reduce((s, o) => s + Number(o.total), 0);
    const totalGastos = gastos.reduce((s, g) => s + Number(g.monto), 0);
    const ventasTotales = totalEfectivo + totalTransfer;

    const [ins] = await conn.query(
      `INSERT INTO corte_caja (fecha_cierre, total_ventas, total_efectivo, total_transferencia, total_gastos, num_ordenes, fondo_inicial)
       VALUES (NOW(), ?, ?, ?, ?, ?, ?)`,
      [ventasTotales, totalEfectivo, totalTransfer, totalGastos, pendientes.length, fondoActual]
    );
    const idCorte = ins.insertId;

    if (gastos.length > 0) {
      const idsGastos = gastos.map(g => g.id_gasto);
      await conn.query('UPDATE gasto SET id_corte = ? WHERE id_gasto IN (?)', [idCorte, idsGastos]);
    }
    await conn.commit();
    fondoActual = 0; // Reiniciar el fondo después del corte
    res.json({ id_corte: idCorte, totalEfectivo, totalTransfer, totalGastos });
  } catch (e) {
    await conn.rollback();
    res.status(500).json({ error: e.message });
  } finally { conn.release(); }
});

export default router;