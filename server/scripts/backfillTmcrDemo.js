/**
 * Rellena inicio_consulta en reservas demo para calcular TMCR.
 * Uso: node scripts/backfillTmcrDemo.js
 */
import pool from '../src/database/connection.js';

const DURACIONES = [95, 120, 145, 180, 210, 240, 270, 310, 360, 420, 480, 540, 600, 720, 180, 195, 225, 255, 330];

async function main() {
    const [reservas] = await pool.query(
        `
        SELECT
            r.id_reserva,
            r.codigo_reserva,
            p.fecha AS fecha_pago
        FROM reserva r
        INNER JOIN factura f ON f.id_reserva = r.id_reserva
        INNER JOIN pago p ON p.id_factura = f.id_factura AND p.estado = 'completado'
        WHERE r.codigo_reserva LIKE 'RS-DEMO-%'
          AND r.inicio_consulta IS NULL
        ORDER BY r.id_reserva ASC
        `
    );

    if (reservas.length === 0) {
        console.log('No hay reservas demo pendientes de backfill TMCR.');
        await pool.end();
        return;
    }

    let actualizadas = 0;

    for (let i = 0; i < reservas.length; i += 1) {
        const reserva = reservas[i];
        const segundos = DURACIONES[i % DURACIONES.length];
        const inicio = new Date(new Date(reserva.fecha_pago).getTime() - segundos * 1000);

        await pool.query(
            'UPDATE reserva SET inicio_consulta = ? WHERE id_reserva = ?',
            [inicio, reserva.id_reserva]
        );

        actualizadas += 1;
        console.log(`  ✓ ${reserva.codigo_reserva} — TMCR simulado: ${segundos} seg`);
    }

    console.log(`\n${actualizadas} reservas demo actualizadas con inicio_consulta.`);
    await pool.end();
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
