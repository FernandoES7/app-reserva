DROP DATABASE IF EXISTS hostal_boutique;
CREATE DATABASE hostal_boutique
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
USE hostal_boutique;

CREATE TABLE hotel (
  id_hotel     INT AUTO_INCREMENT PRIMARY KEY,
  nombre       VARCHAR(100) NOT NULL,
  direccion    VARCHAR(200) NOT NULL,
  telefono     VARCHAR(20),
  email        VARCHAR(150),
  categoria    VARCHAR(50),
  activo       BOOLEAN NOT NULL DEFAULT TRUE,

  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
               ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE tipo_habitacion (
  id_tipo          INT AUTO_INCREMENT PRIMARY KEY,
  nombre           VARCHAR(100) NOT NULL,
  descripcion      TEXT,
  capacidad        INT NOT NULL,
  precio_base      DECIMAL(10,2) NOT NULL,
  imagen_url       VARCHAR(500),
  cantidad_total   INT NOT NULL DEFAULT 1,
  activo           BOOLEAN NOT NULL DEFAULT TRUE,

  created_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at       TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                   ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_tipo_nombre (nombre)
);

CREATE TABLE cliente (
  id_cliente           INT AUTO_INCREMENT PRIMARY KEY,
  nombre               VARCHAR(100) NOT NULL,
  email                VARCHAR(150) NOT NULL UNIQUE,
  password_hash        VARCHAR(255) NOT NULL,
  telefono             VARCHAR(20),
  documento            VARCHAR(30) NOT NULL,
  fecha_registro       DATE NOT NULL DEFAULT (CURDATE()),
  estado               ENUM('activo', 'inactivo') NOT NULL DEFAULT 'activo',
  reset_token          VARCHAR(255) NULL,
  reset_token_expires  DATETIME NULL,

  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                       ON UPDATE CURRENT_TIMESTAMP,

  UNIQUE KEY uq_cliente_documento (documento)
);

CREATE TABLE empleado (
  id_empleado          INT AUTO_INCREMENT PRIMARY KEY,
  id_hotel             INT NOT NULL,
  nombre               VARCHAR(100) NOT NULL,
  rol ENUM(
      'admin',
      'gerente',
      'recepcion',
      'limpieza'
  ) NOT NULL DEFAULT 'admin',
  email                VARCHAR(150) NOT NULL UNIQUE,
  password_hash        VARCHAR(255) NOT NULL,
  telefono             VARCHAR(20),
  estado               ENUM('activo', 'inactivo')
                        NOT NULL DEFAULT 'activo',
  reset_token          VARCHAR(255) NULL,
  reset_token_expires  DATETIME NULL,

  created_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at           TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                       ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_empleado_hotel
    FOREIGN KEY (id_hotel)
    REFERENCES hotel(id_hotel)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

CREATE TABLE habitacion (
  id_habitacion   INT AUTO_INCREMENT PRIMARY KEY,
  id_tipo         INT NOT NULL,
  id_hotel        INT NOT NULL,
  numero          VARCHAR(10) NOT NULL,
  piso            INT NOT NULL,
  estado ENUM(
      'disponible',
      'mantenimiento',
      'ocupada'
  ) NOT NULL DEFAULT 'disponible',

  created_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                  ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_habitacion_tipo
    FOREIGN KEY (id_tipo)
    REFERENCES tipo_habitacion(id_tipo)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT fk_habitacion_hotel
    FOREIGN KEY (id_hotel)
    REFERENCES hotel(id_hotel)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  UNIQUE KEY uq_habitacion_hotel_numero
    (id_hotel, numero)
);

CREATE TABLE reserva (
  id_reserva             INT AUTO_INCREMENT PRIMARY KEY,
  id_cliente             INT NOT NULL,
  id_empleado            INT NULL
                          COMMENT 'NULL si la reserva fue realizada por el cliente en línea',
  codigo_reserva         VARCHAR(20) NOT NULL,
  fecha_reserva          DATE NOT NULL DEFAULT (CURDATE()),
  fecha_checkin          DATE NOT NULL,
  fecha_checkout         DATE NOT NULL,
  num_huespedes          INT NOT NULL,
  total                  DECIMAL(10,2) NOT NULL,
  estado ENUM(
      'pendiente',
      'confirmada',
      'cancelada',
      'completada'
  ) NOT NULL DEFAULT 'pendiente',
  -- Datos de check-in
  fecha_checkin_real     DATETIME NULL,
  observacion_checkin    VARCHAR(255) NULL,
  -- Datos de check-out
  fecha_checkout_real    DATETIME NULL,
  observacion_checkout   VARCHAR(255) NULL,

  inicio_consulta        DATETIME NULL
                         COMMENT 'Momento en que el cliente inició la consulta de disponibilidad',

  created_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at             TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                         ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_reserva_cliente
    FOREIGN KEY (id_cliente)
    REFERENCES cliente(id_cliente)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  CONSTRAINT fk_reserva_empleado
    FOREIGN KEY (id_empleado)
    REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE
    ON DELETE SET NULL,

  CONSTRAINT chk_reserva_fechas
    CHECK (fecha_checkout > fecha_checkin),

  UNIQUE KEY uq_reserva_codigo (codigo_reserva)
);

CREATE TABLE reserva_habitacion (
  id_detalle            INT AUTO_INCREMENT PRIMARY KEY,
  id_reserva            INT NOT NULL,
  id_habitacion         INT NOT NULL,
  precio_noche          DECIMAL(10,2) NOT NULL,
  
  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                        ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_rh_reserva
    FOREIGN KEY (id_reserva)
    REFERENCES reserva(id_reserva)
    ON UPDATE CASCADE
    ON DELETE CASCADE,

  CONSTRAINT fk_rh_habitacion
    FOREIGN KEY (id_habitacion)
    REFERENCES habitacion(id_habitacion)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  UNIQUE KEY uq_reserva_habitacion
    (id_reserva, id_habitacion)
);

CREATE TABLE cancelacion (
  id_cancelacion        INT AUTO_INCREMENT PRIMARY KEY,
  id_reserva            INT NOT NULL,
  motivo                VARCHAR(255),
  fecha                 DATE NOT NULL DEFAULT (CURDATE()),
  id_empleado           INT NULL,

  created_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at            TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                        ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_cancelacion_reserva
    FOREIGN KEY (id_reserva)
    REFERENCES reserva(id_reserva)
    ON UPDATE CASCADE
    ON DELETE CASCADE,

  CONSTRAINT fk_cancelacion_empleado
    FOREIGN KEY (id_empleado)
    REFERENCES empleado(id_empleado)
    ON UPDATE CASCADE
    ON DELETE SET NULL,

  UNIQUE KEY uq_cancelacion_reserva (id_reserva)
);

CREATE TABLE factura (
  id_factura        INT AUTO_INCREMENT PRIMARY KEY,
  id_reserva        INT NOT NULL,
  numero_factura    VARCHAR(30) NOT NULL UNIQUE,
  subtotal          DECIMAL(10,2) NOT NULL,
  impuestos         DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  total             DECIMAL(10,2) NOT NULL,
  fecha             DATE NOT NULL DEFAULT (CURDATE()),
  estado ENUM(
      'borrador',
      'emitida',
      'anulada'
  ) NOT NULL DEFAULT 'emitida',

  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_factura_reserva
    FOREIGN KEY (id_reserva)
    REFERENCES reserva(id_reserva)
    ON UPDATE CASCADE
    ON DELETE RESTRICT,

  UNIQUE KEY uq_factura_reserva (id_reserva)
);

CREATE TABLE pago (
  id_pago           INT AUTO_INCREMENT PRIMARY KEY,
  id_factura        INT NOT NULL,
  monto             DECIMAL(10,2) NOT NULL,
  fecha             DATETIME NOT NULL
                    DEFAULT CURRENT_TIMESTAMP,
  estado ENUM(
      'pendiente',
      'completado',
      'fallido',
      'reembolsado'
  ) NOT NULL DEFAULT 'completado',
  referencia        VARCHAR(100),
  created_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at        TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
                    ON UPDATE CURRENT_TIMESTAMP,

  CONSTRAINT fk_pago_factura
    FOREIGN KEY (id_factura)
    REFERENCES factura(id_factura)
    ON UPDATE CASCADE
    ON DELETE RESTRICT
);

-- ==========================================
-- DATOS INSERTADOS
-- ==========================================

INSERT INTO hotel (nombre, direccion, telefono, email, categoria) VALUES (
    'Hostal José Luis', 'Av. Principal 123, Lima', '+51 999 000 000', 'contacto@hostaljoseluis.com', 'Boutique');

SET @id_hotel = LAST_INSERT_ID();

-- ==========================================
-- EMPLEADO ADMINISTRADOR INICIAL
-- Contraseña: Admin123!
-- ==========================================

INSERT INTO empleado (id_hotel, nombre, rol, email, password_hash, telefono, estado) 
	VALUES (@id_hotel,'Administrador Sistema','admin','admin@hostal.local',
    '$2b$10$gXbp2w5Fn7ZBFjQpv.Uk/ush5WghqaSwJBERyI3rHFGDPny5pjZry',NULL,'activo');

SET @id_empleado_admin = LAST_INSERT_ID();

-- ==========================================
-- TIPOS DE HABITACIÓN
-- ==========================================

INSERT INTO tipo_habitacion (nombre, descripcion, capacidad, precio_base, imagen_url, cantidad_total) VALUES
(
    'Habitación Simple',
    'Habitación acogedora perfecta para viajeros solitarios. Incluye cama individual, baño privado, TV y WiFi.',
    1,
    120.00,
    'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?w=600&q=80',
    4
),

(
    'Habitación Doble',
    'Espaciosa habitación con cama matrimonial. Ideal para parejas. Incluye baño privado, TV, minibar y WiFi.',
    2,
    180.00,
    'https://images.unsplash.com/photo-1618773928121-c32242e63f39?w=600&q=80',
    4
),

(
    'Habitación Familiar',
    'Amplia habitación con dos camas matrimoniales. Perfecta para familias. Incluye baño privado, TV, minibar y WiFi.',
    4,
    250.00,
    'https://images.unsplash.com/photo-1566665797739-1674de7a421a?w=600&q=80',
    2
),

(
    'Suite Premium',
    'Lujosa suite con sala de estar separada, jacuzzi privado y vista panorámica. La experiencia definitiva de confort.',
    2,
    450.00,
    'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?w=600&q=80',
    1
);

-- ==========================================
-- VARIABLES DE TIPOS DE HABITACIÓN
-- ==========================================

SELECT id_tipo
INTO @tipo_simple
FROM tipo_habitacion
WHERE nombre = 'Habitación Simple';

SELECT id_tipo
INTO @tipo_doble
FROM tipo_habitacion
WHERE nombre = 'Habitación Doble';

SELECT id_tipo
INTO @tipo_familiar
FROM tipo_habitacion
WHERE nombre = 'Habitación Familiar';

SELECT id_tipo
INTO @tipo_suite
FROM tipo_habitacion
WHERE nombre = 'Suite Premium';

-- ==========================================
-- HABITACIONES
-- ==========================================

INSERT INTO habitacion (id_tipo, id_hotel, numero, piso, estado) VALUES

-- Simples
(@tipo_simple, @id_hotel, '101', 1, 'disponible'),
(@tipo_simple, @id_hotel, '102', 1, 'disponible'),
(@tipo_simple, @id_hotel, '201', 2, 'disponible'),
(@tipo_simple, @id_hotel, '202', 2, 'disponible'),

-- Dobles
(@tipo_doble, @id_hotel, '103', 1, 'disponible'),
(@tipo_doble, @id_hotel, '104', 1, 'disponible'),
(@tipo_doble, @id_hotel, '203', 2, 'disponible'),
(@tipo_doble, @id_hotel, '204', 2, 'disponible'),

-- Familiares
(@tipo_familiar, @id_hotel, '105', 1, 'disponible'),
(@tipo_familiar, @id_hotel, '205', 2, 'disponible'),

-- Suite
(@tipo_suite, @id_hotel, '301', 3, 'disponible');

INSERT INTO cliente (nombre,email,password_hash,telefono,documento)
VALUES ('Juan Pérez', 'juan@email.com', '$2b$10$gXbp2w5Fn7ZBFjQpv.Uk/ush5WghqaSwJBERyI3rHFGDPny5pjZry', '999111222', '12345678'),
	('María López','maria@email.com', '$2b$10$gXbp2w5Fn7ZBFjQpv.Uk/ush5WghqaSwJBERyI3rHFGDPny5pjZry', '999333444', '87654321');

SELECT * FROM hotel;
SELECT * FROM cliente;
SELECT * FROM empleado;
SELECT * FROM reserva;
SELECT * FROM reserva_habitacion;
SELECT * FROM factura;
SELECT * FROM pago;
SELECT * FROM cancelacion;
SELECT * FROM habitacion;
SELECT * FROM tipo_habitacion;