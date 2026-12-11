CREATE DATABASE IF NOT EXISTS birrieria_db;
USE birrieria_db;

-- ============ MESAS ============
CREATE TABLE mesa (
    id_mesa INT AUTO_INCREMENT PRIMARY KEY,
    numero INT NOT NULL UNIQUE,
    capacidad INT NOT NULL DEFAULT 4,
    estado ENUM('libre','ocupada') DEFAULT 'libre'
);

-- ============ CATEGORÍAS ============
CREATE TABLE categoria (
    id_categoria INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL
);

-- ============ PRODUCTOS ============
CREATE TABLE producto (
    id_producto INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    precio DECIMAL(10,2) NOT NULL,
    tipo ENUM('comida','bebida') NOT NULL,
    id_categoria INT,
    stock INT DEFAULT 0,
    activo BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (id_categoria) REFERENCES categoria(id_categoria)
);

-- ============ ÓRDENES (con metodo_pago) ============
CREATE TABLE orden (
    id_orden INT AUTO_INCREMENT PRIMARY KEY,
    id_mesa INT NOT NULL,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    estado ENUM('abierta','pagada','cancelada') DEFAULT 'abierta',
    metodo_pago ENUM('efectivo','transferencia') DEFAULT NULL,
    fecha_pago DATETIME DEFAULT NULL,
    total DECIMAL(10,2) DEFAULT 0,
    FOREIGN KEY (id_mesa) REFERENCES mesa(id_mesa)
);

-- ============ DETALLE N:N ============
CREATE TABLE detalle_orden (
    id_detalle INT AUTO_INCREMENT PRIMARY KEY,
    id_orden INT NOT NULL,
    id_producto INT NOT NULL,
    cantidad INT NOT NULL DEFAULT 1,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) GENERATED ALWAYS AS (cantidad * precio_unitario) STORED,
    FOREIGN KEY (id_orden) REFERENCES orden(id_orden) ON DELETE CASCADE,
    FOREIGN KEY (id_producto) REFERENCES producto(id_producto)
);

-- ============ CORTES DE CAJA (desglosados por método) ============
CREATE TABLE corte_caja (
    id_corte INT AUTO_INCREMENT PRIMARY KEY,
    fecha_apertura DATETIME DEFAULT CURRENT_TIMESTAMP,
    fecha_cierre DATETIME,
    total_ventas DECIMAL(10,2) DEFAULT 0,
    total_efectivo DECIMAL(10,2) DEFAULT 0,
    total_transferencia DECIMAL(10,2) DEFAULT 0,
    num_ordenes INT DEFAULT 0
);

-- ============ DATOS INICIALES ============
INSERT INTO categoria (nombre) VALUES
('Consomés'),('Birria'),('Tacos'),('Promos'),('Bebidas');

INSERT INTO producto (nombre, precio, tipo, id_categoria, stock) VALUES
('Consomé grande', 150.00, 'comida', 1, 50),
('Consomé mediano', 80.00, 'comida', 1, 50),
('Birriamen', 95.00, 'comida', 2, 40),
('Tacos', 25.00, 'comida', 3, 200),
('Quesabirria', 35.00, 'comida', 3, 100),
('Promo Quesabirria', 100.00, 'comida', 4, 30),
('Promo Birriamen', 150.00, 'comida', 4, 30),
('Maracuyá', 30.00, 'bebida', 5, 60),
('Jamaica', 30.00, 'bebida', 5, 60),
('Horchata', 30.00, 'bebida', 5, 60),
('Limón con chía', 30.00, 'bebida', 5, 60),
('Limón con fresa', 30.00, 'bebida', 5, 60),
('Coca Cola', 35.00, 'bebida', 5, 80);

INSERT INTO mesa (numero, capacidad) VALUES (1,4),(2,4),(3,6),(4,2),(5,8);