/**
 * Agrega inicio_consulta a reserva para el indicador TMCR.
 * Uso: node scripts/migrateTmcr.js
 */
import pool from '../src/database/connection.js';

async function main() {
    try {
        await pool.query(`
            ALTER TABLE reserva
            ADD COLUMN inicio_consulta DATETIME NULL
            COMMENT 'Momento en que el cliente inició la consulta de disponibilidad'
            AFTER observacion_checkout
        `);
        console.log('Columna inicio_consulta agregada.');
    } catch (error) {
        if (error.code === 'ER_DUP_FIELDNAME') {
            console.log('Columna inicio_consulta ya existe.');
        } else {
            throw error;
        }
    } finally {
        await pool.end();
    }
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
