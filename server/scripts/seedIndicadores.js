/**
 * Inserta reservas de prueba para validar RevPAR, ADR, densidad por día y tasa de errores.
 * Uso: node scripts/seedIndicadores.js
 */
import pool from '../src/database/connection.js';

const CODIGO_PREFIX = 'RS-DEMO-';

const RESERVAS_DEMO = [
    { codigo: 'RS-DEMO-001', clienteIdx: 0, fechaReserva: '2026-07-01', checkin: '2026-07-01', checkout: '2026-07-04', huespedes: 1, habitacionNum: '101', precioNoche: 120, estado: 'confirmada', tmcrSegundos: 120 },
    { codigo: 'RS-DEMO-002', clienteIdx: 1, fechaReserva: '2026-07-01', checkin: '2026-07-02', checkout: '2026-07-05', huespedes: 2, habitacionNum: '102', precioNoche: 120, estado: 'confirmada', tmcrSegundos: 180 },
    { codigo: 'RS-DEMO-003', clienteIdx: 0, fechaReserva: '2026-07-02', checkin: '2026-07-03', checkout: '2026-07-06', huespedes: 1, habitacionNum: '201', precioNoche: 120, estado: 'completada', tmcrSegundos: 240 },
    { codigo: 'RS-DEMO-004', clienteIdx: 1, fechaReserva: '2026-07-03', checkin: '2026-07-03', checkout: '2026-07-05', huespedes: 2, habitacionNum: '103', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 95 },
    { codigo: 'RS-DEMO-005', clienteIdx: 0, fechaReserva: '2026-07-03', checkin: '2026-07-04', checkout: '2026-07-07', huespedes: 1, habitacionNum: '202', precioNoche: 120, estado: 'confirmada', tmcrSegundos: 210 },
    { codigo: 'RS-DEMO-006', clienteIdx: 1, fechaReserva: '2026-07-03', checkin: '2026-07-05', checkout: '2026-07-08', huespedes: 2, habitacionNum: '104', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 360 },
    { codigo: 'RS-DEMO-007', clienteIdx: 0, fechaReserva: '2026-07-03', checkin: '2026-07-06', checkout: '2026-07-09', huespedes: 1, habitacionNum: '203', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 145 },
    { codigo: 'RS-DEMO-008', clienteIdx: 1, fechaReserva: '2026-07-04', checkin: '2026-07-04', checkout: '2026-07-07', huespedes: 2, habitacionNum: '204', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 270 },
    { codigo: 'RS-DEMO-009', clienteIdx: 0, fechaReserva: '2026-07-04', checkin: '2026-07-08', checkout: '2026-07-12', huespedes: 4, habitacionNum: '105', precioNoche: 250, estado: 'confirmada', tmcrSegundos: 420 },
    { codigo: 'RS-DEMO-010', clienteIdx: 1, fechaReserva: '2026-07-04', checkin: '2026-07-10', checkout: '2026-07-14', huespedes: 4, habitacionNum: '205', precioNoche: 250, estado: 'confirmada', tmcrSegundos: 310 },
    { codigo: 'RS-DEMO-011', clienteIdx: 0, fechaReserva: '2026-07-05', checkin: '2026-07-07', checkout: '2026-07-10', huespedes: 1, habitacionNum: '301', precioNoche: 450, estado: 'confirmada', tmcrSegundos: 540 },
    { codigo: 'RS-DEMO-012', clienteIdx: 1, fechaReserva: '2026-07-06', checkin: '2026-07-12', checkout: '2026-07-15', huespedes: 2, habitacionNum: '101', precioNoche: 120, estado: 'confirmada', tmcrSegundos: 195 },
    { codigo: 'RS-DEMO-013', clienteIdx: 0, fechaReserva: '2026-07-06', checkin: '2026-07-15', checkout: '2026-07-18', huespedes: 1, habitacionNum: '102', precioNoche: 120, estado: 'confirmada', tmcrSegundos: 255 },
    { codigo: 'RS-DEMO-014', clienteIdx: 1, fechaReserva: '2026-07-07', checkin: '2026-07-18', checkout: '2026-07-22', huespedes: 2, habitacionNum: '201', precioNoche: 120, estado: 'confirmada', tmcrSegundos: 480 },
    { codigo: 'RS-DEMO-015', clienteIdx: 0, fechaReserva: '2026-07-08', checkin: '2026-07-20', checkout: '2026-07-25', huespedes: 2, habitacionNum: '103', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 600 },
    { codigo: 'RS-DEMO-016', clienteIdx: 1, fechaReserva: '2026-07-10', checkin: '2026-06-28', checkout: '2026-07-02', huespedes: 1, habitacionNum: '202', precioNoche: 120, estado: 'completada', tmcrSegundos: 225 },
    { codigo: 'RS-DEMO-017', clienteIdx: 0, fechaReserva: '2026-07-11', checkin: '2026-07-22', checkout: '2026-07-26', huespedes: 2, habitacionNum: '104', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 330 },
    { codigo: 'RS-DEMO-018', clienteIdx: 1, fechaReserva: '2026-07-17', checkin: '2026-07-25', checkout: '2026-07-31', huespedes: 2, habitacionNum: '203', precioNoche: 180, estado: 'confirmada', tmcrSegundos: 720 },
    { codigo: 'RS-DEMO-019', clienteIdx: 0, fechaReserva: '2026-07-20', checkin: '2026-07-01', checkout: '2026-07-02', huespedes: 1, habitacionNum: '204', precioNoche: 180, estado: 'cancelada', tmcrSegundos: null },
];

const noches = (checkin, checkout) => {
    const start = new Date(`${checkin}T00:00:00`);
    const end = new Date(`${checkout}T00:00:00`);
    return Math.round((end - start) / (1000 * 60 * 60 * 24));
};

async function main() {
    const [clientes] = await pool.query(
        'SELECT id_cliente, nombre, email FROM cliente ORDER BY id_cliente ASC'
    );

    if (clientes.length === 0) {
        console.error('No hay clientes en la base de datos. Ejecuta sql_hostal_new.sql primero.');
        process.exit(1);
    }

    console.log(`Clientes encontrados: ${clientes.length}`);
    clientes.forEach((c) => console.log(`  - ${c.id_cliente}: ${c.nombre} (${c.email})`));

    const [habitaciones] = await pool.query(
        'SELECT id_habitacion, numero FROM habitacion ORDER BY id_habitacion ASC'
    );
    const habitacionPorNumero = Object.fromEntries(
        habitaciones.map((h) => [h.numero, h.id_habitacion])
    );

    const [[{ existentes }]] = await pool.query(
        `SELECT COUNT(*) AS existentes FROM reserva WHERE codigo_reserva LIKE ?`,
        [`${CODIGO_PREFIX}%`]
    );

    if (Number(existentes) > 0) {
        console.log(`\nYa existen ${existentes} reservas demo (${CODIGO_PREFIX}*). Omitiendo inserción.`);
        process.exit(0);
    }

    const conn = await pool.getConnection();
    let insertadas = 0;

    try {
        await conn.beginTransaction();

        for (const demo of RESERVAS_DEMO) {
            const cliente = clientes[demo.clienteIdx % clientes.length];
            const idHabitacion = habitacionPorNumero[demo.habitacionNum];

            if (!idHabitacion) {
                throw new Error(`Habitación ${demo.habitacionNum} no encontrada`);
            }

            const numNoches = noches(demo.checkin, demo.checkout);
            const total = Number((demo.precioNoche * numNoches).toFixed(2));
            const numeroFactura = demo.codigo.replace('RS-', 'FAC-');
            const fechaPago = new Date(`${demo.fechaReserva}T12:00:00`);
            const inicioConsulta = demo.tmcrSegundos
                ? new Date(fechaPago.getTime() - demo.tmcrSegundos * 1000)
                : null;

            const [resResult] = await conn.query(
                `
                INSERT INTO reserva (
                    id_cliente, id_empleado, codigo_reserva, fecha_reserva,
                    fecha_checkin, fecha_checkout, num_huespedes, total, estado,
                    inicio_consulta
                )
                VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
                `,
                [
                    cliente.id_cliente,
                    demo.codigo,
                    demo.fechaReserva,
                    demo.checkin,
                    demo.checkout,
                    demo.huespedes,
                    total,
                    demo.estado,
                    inicioConsulta,
                ]
            );

            const idReserva = resResult.insertId;

            await conn.query(
                `
                INSERT INTO reserva_habitacion (id_reserva, id_habitacion, precio_noche)
                VALUES (?, ?, ?)
                `,
                [idReserva, idHabitacion, demo.precioNoche]
            );

            if (demo.estado !== 'cancelada') {
                const [facResult] = await conn.query(
                    `
                    INSERT INTO factura (id_reserva, numero_factura, subtotal, impuestos, total, estado)
                    VALUES (?, ?, ?, 0, ?, 'emitida')
                    `,
                    [idReserva, numeroFactura, total, total]
                );

                await conn.query(
                    `
                    INSERT INTO pago (id_factura, monto, fecha, referencia, estado)
                    VALUES (?, ?, ?, ?, 'completado')
                    `,
                    [facResult.insertId, total, fechaPago, `SIM-${demo.codigo}`]
                );
            }

            insertadas += 1;
            console.log(`  ✓ ${demo.codigo} — ${cliente.nombre} — Hab. ${demo.habitacionNum} — S/ ${total}`);
        }

        await conn.commit();
        console.log(`\n${insertadas} reservas demo insertadas correctamente.`);
    } catch (error) {
        await conn.rollback();
        console.error('Error al insertar datos demo:', error.message);
        process.exit(1);
    } finally {
        conn.release();
        await pool.end();
    }
}

main();
