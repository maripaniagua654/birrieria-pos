import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { testConnection } from './db.js';
import productosRouter from './routes/productos.js';
import mesasRouter from './routes/mesas.js';
import ordenesRouter from './routes/ordenes.js';
import cajaRouter from './routes/caja.js';
import gastosRouter from './routes/gastos.js'; 
import carneRouter from './routes/carne.js';

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/productos', productosRouter);
app.use('/api/mesas', mesasRouter);
app.use('/api/ordenes', ordenesRouter);
app.use('/api/caja', cajaRouter);
app.use('/api/gastos', gastosRouter);
app.use('/api/carne', carneRouter);

app.get('/api', (req, res) => res.json({ ok: true, msg: 'API Birriería 🍲' }));

// Fallback SPA (compatible con Express 4)
app.get(/(.*)/, (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 Servidor en http://localhost:${PORT}`);
  testConnection().catch(e => console.error('❌ MySQL:', e.message));
});
