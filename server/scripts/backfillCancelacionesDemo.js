/**
 * Registra motivos de cancelación en reservas demo canceladas.
 * Uso: node scripts/backfillCancelacionesDemo.js
 */
import pool from '../src/database/connection.js';

const MOTIVOS = [
    'Cambio de planes del cliente',
    'Cancelada por el administrador',
    'Sin motivo registrado',
];

async function main() {
    const [sinRegistro] = await pool.query(
        `
        SELECT r.id_reserva, r.codigo_reserva
        FROM reserva r
        LEFT JOIN cancelacion c ON c.id_reserva = r.id_reserva
        WHERE r.estado = 'cancelada'
          AND c.id_cancelacion IS NULL
        ORDER BY r.id_reserva ASC
        `
    );

    if (sinRegistro.length === 0) {
        console.log('Todas las reservas canceladas ya tienen registro en cancelacion.');
        await pool.end();
        return;
    }

    for (let i = 0; i < sinRegistro.length; i += 1) {
        const row = sinRegistro[i];
        const motivo = MOTIVOS[i % MOTIVOS.length];
        await pool.query(
            'INSERT INTO cancelacion (id_reserva, motivo, id_empleado) VALUES (?, ?, NULL)',
            [row.id_reserva, motivo]
        );
        console.log(`  ✓ ${row.codigo_reserva} — ${motivo}`);
    }

    console.log(`\n${sinRegistro.length} registro(s) de cancelación insertados.`);
    await pool.end();
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
