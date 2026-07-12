import pool from '../database/connection.js';

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DIAS_SEMANA = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

const toDateStr = (value) => {
    if (!value) return null;
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return String(value).slice(0, 10);
};

const expandNights = (checkin, checkout) => {
    const nights = [];
    const start = new Date(`${toDateStr(checkin)}T00:00:00`);
    const end = new Date(`${toDateStr(checkout)}T00:00:00`);
    const cur = new Date(start);

    while (cur < end) {
        nights.push(cur.toISOString().slice(0, 10));
        cur.setDate(cur.getDate() + 1);
    }

    return nights;
};

const daysInMonth = (year, month) => new Date(year, month, 0).getDate();

const calcRevparAdr = async (year, month) => {
    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const monthEnd = `${year}-${String(month).padStart(2, '0')}-${String(daysInMonth(year, month)).padStart(2, '0')}`;

    const [[{ habitacionesDisponibles }]] = await pool.query(
        `
        SELECT COUNT(*) AS habitacionesDisponibles
        FROM habitacion
        WHERE estado != 'mantenimiento'
        `
    );

    const [filas] = await pool.query(
        `
        SELECT
            rh.id_habitacion,
            rh.precio_noche,
            r.fecha_checkin,
            r.fecha_checkout
        FROM reserva_habitacion rh
        INNER JOIN reserva r ON r.id_reserva = rh.id_reserva
        WHERE r.estado IN ('confirmada', 'completada')
          AND r.fecha_checkin <= ?
          AND r.fecha_checkout > ?
        `,
        [monthEnd, monthStart]
    );

    let ingresoTotal = 0;
    let nochesVendidas = 0;
    const ingresoPorDia = {};

    for (const fila of filas) {
        const precio = Number(fila.precio_noche);
        for (const noche of expandNights(fila.fecha_checkin, fila.fecha_checkout)) {
            if (noche >= monthStart && noche <= monthEnd) {
                ingresoTotal += precio;
                nochesVendidas += 1;
                ingresoPorDia[noche] = (ingresoPorDia[noche] || 0) + precio;
            }
        }
    }

    const diasMes = daysInMonth(year, month);
    const habitaciones = Number(habitacionesDisponibles) || 1;

    const revpar =
        ingresoTotal / (habitaciones * diasMes);

    const adr = nochesVendidas > 0 ? ingresoTotal / nochesVendidas : 0;

    return {
        revpar: Math.round(revpar * 100) / 100,
        adr: Math.round(adr * 100) / 100,
        ingresoTotal: Math.round(ingresoTotal * 100) / 100,
        nochesVendidas,
        habitacionesDisponibles: habitaciones,
    };
};

const calcDensidadDemanda = async (year, month) => {
    const [filas] = await pool.query(
        `
        SELECT
            DAYOFWEEK(fecha_reserva) AS dia_semana,
            COUNT(*) AS total
        FROM reserva
        WHERE estado != 'cancelada'
          AND YEAR(fecha_reserva) = ?
          AND MONTH(fecha_reserva) = ?
        GROUP BY DAYOFWEEK(fecha_reserva)
        `,
        [year, month]
    );

    const porDia = Object.fromEntries(
        filas.map((f) => [Number(f.dia_semana), Number(f.total)])
    );

    const totalMes = Object.values(porDia).reduce((sum, n) => sum + n, 0);

    const densidad = [1, 2, 3, 4, 5, 6, 7].map((dow) => {
        const count = porDia[dow] || 0;
        return {
            dia: DIAS_SEMANA[dow - 1],
            diaNum: dow,
            total: count,
            pct: totalMes > 0 ? Math.round((count / totalMes) * 100) : 0,
        };
    });

    const pico = densidad.reduce(
        (max, item) => (item.pct > max.pct ? item : max),
        { dia: '—', pct: 0, total: 0 }
    );

    return { densidad, pico, totalMes };
};

const calcTasaCancelacion = async (year, month) => {
    const [[row]] = await pool.query(
        `
        SELECT
            COUNT(*) AS totalReservas,
            COALESCE(SUM(CASE WHEN estado = 'cancelada' THEN 1 ELSE 0 END), 0) AS canceladas
        FROM reserva
        WHERE YEAR(fecha_reserva) = ?
          AND MONTH(fecha_reserva) = ?
        `,
        [year, month]
    );

    const total = Number(row.totalReservas);
    const canceladas = Number(row.canceladas);
    const tasa = total > 0 ? Math.round((canceladas / total) * 10000) / 100 : 0;

    return { tasa, totalCanceladas: canceladas, totalReservas: total };
};

const calcResumenDia = async () => {
    const [[row]] = await pool.query(
        `
        SELECT
            COUNT(*) AS totalReservas,
            COALESCE(SUM(CASE WHEN estado != 'cancelada' THEN 1 ELSE 0 END), 0) AS reservasEfectivas,
            COALESCE(SUM(CASE WHEN estado != 'cancelada' THEN num_huespedes ELSE 0 END), 0) AS huespedes,
            COALESCE(SUM(CASE WHEN estado != 'cancelada' THEN total ELSE 0 END), 0) AS ingresos,
            COALESCE(SUM(CASE WHEN estado = 'cancelada' THEN 1 ELSE 0 END), 0) AS canceladas
        FROM reserva
        WHERE DATE(created_at) = CURDATE()
        `
    );

    return {
        fecha: toDateStr(new Date()),
        totalReservas: Number(row.totalReservas),
        reservasEfectivas: Number(row.reservasEfectivas),
        huespedes: Number(row.huespedes),
        ingresos: Math.round(Number(row.ingresos) * 100) / 100,
        canceladas: Number(row.canceladas),
    };
};

const calcResumenMes = async (year, month) => {
    const [[row]] = await pool.query(
        `
        SELECT
            COUNT(*) AS totalReservas,
            COALESCE(SUM(CASE WHEN estado IN ('confirmada', 'completada') THEN 1 ELSE 0 END), 0) AS reservasActivas,
            COALESCE(SUM(CASE WHEN estado IN ('confirmada', 'completada') THEN num_huespedes ELSE 0 END), 0) AS huespedes,
            COALESCE(SUM(CASE WHEN estado IN ('confirmada', 'completada') THEN total ELSE 0 END), 0) AS ingresos,
            COALESCE(SUM(CASE WHEN estado = 'cancelada' THEN 1 ELSE 0 END), 0) AS canceladas
        FROM reserva
        WHERE YEAR(fecha_reserva) = ?
          AND MONTH(fecha_reserva) = ?
        `,
        [year, month]
    );

    return {
        totalReservas: Number(row.totalReservas),
        reservasActivas: Number(row.reservasActivas),
        huespedes: Number(row.huespedes),
        ingresos: Math.round(Number(row.ingresos) * 100) / 100,
        canceladas: Number(row.canceladas),
    };
};

const formatTmcrSegundos = (segundos) => {
    const s = Math.round(Number(segundos) || 0);
    if (s <= 0) return { segundos: 0, etiqueta: '—' };
    if (s < 60) return { segundos: s, etiqueta: `${s} seg` };
    const min = Math.floor(s / 60);
    const rest = s % 60;
    if (min < 60) {
        return {
            segundos: s,
            etiqueta: rest > 0 ? `${min} min ${rest} seg` : `${min} min`,
        };
    }
    const hrs = Math.floor(min / 60);
    const minRest = min % 60;
    return {
        segundos: s,
        etiqueta: minRest > 0 ? `${hrs} h ${minRest} min` : `${hrs} h`,
    };
};

const calcTmcr = async (year, month) => {
    const [[row]] = await pool.query(
        `
        SELECT
            COUNT(*) AS totalConDatos,
            COALESCE(AVG(
                TIMESTAMPDIFF(SECOND, r.inicio_consulta, p.fecha)
            ), 0) AS promedioSegundos
        FROM reserva r
        INNER JOIN factura f ON f.id_reserva = r.id_reserva
        INNER JOIN pago p ON p.id_factura = f.id_factura AND p.estado = 'completado'
        WHERE r.inicio_consulta IS NOT NULL
          AND r.estado IN ('confirmada', 'completada')
          AND YEAR(r.fecha_reserva) = ?
          AND MONTH(r.fecha_reserva) = ?
          AND p.fecha >= r.inicio_consulta
        `,
        [year, month]
    );

    const total = Number(row.totalConDatos);
    const promedioSegundos = total > 0 ? Number(row.promedioSegundos) : null;
    const formateado = promedioSegundos != null
        ? formatTmcrSegundos(promedioSegundos)
        : { segundos: null, etiqueta: '—' };

    return {
        tmcrSegundos: formateado.segundos,
        tmcrEtiqueta: formateado.etiqueta,
        reservasConTmcr: total,
    };
};

export const getDashboard = async () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const [[totales]] = await pool.query(
        `
        SELECT COUNT(*) AS total
        FROM reserva
        WHERE estado != 'cancelada'
        `
    );

    const [[habitaciones]] = await pool.query(
        `
        SELECT COUNT(*) AS total
        FROM habitacion
        WHERE estado = 'disponible'
        `
    );

    const [[mesActual]] = await pool.query(
        `
        SELECT
            COALESCE(SUM(num_huespedes), 0) AS huespedes,
            COALESCE(SUM(total), 0) AS ingresos
        FROM reserva
        WHERE estado IN ('confirmada', 'completada')
          AND MONTH(fecha_reserva) = MONTH(CURDATE())
          AND YEAR(fecha_reserva) = YEAR(CURDATE())
        `
    );

    const [filasMensual] = await pool.query(
        `
        SELECT
            MONTH(fecha_reserva) AS mes_num,
            COUNT(*) AS total
        FROM reserva
        WHERE fecha_reserva >= DATE_SUB(CURDATE(), INTERVAL 5 MONTH)
          AND estado != 'cancelada'
        GROUP BY YEAR(fecha_reserva), MONTH(fecha_reserva)
        ORDER BY YEAR(fecha_reserva), MONTH(fecha_reserva)
        `
    );

    const maxMes = Math.max(...filasMensual.map((f) => f.total), 1);
    const mensual = filasMensual.map((f) => ({
        mes: MESES[f.mes_num - 1] || '',
        pct: Math.round((f.total / maxMes) * 100),
    }));

    const [revparAdr, densidadDemanda, tasaCancelacion, tmcr, resumenHoy, resumenMes] = await Promise.all([
        calcRevparAdr(year, month),
        calcDensidadDemanda(year, month),
        calcTasaCancelacion(year, month),
        calcTmcr(year, month),
        calcResumenDia(),
        calcResumenMes(year, month),
    ]);

    return {
        totalReservas: Number(totales.total),
        habitacionesActivas: Number(habitaciones.total),
        huespedesMes: Number(mesActual.huespedes),
        ingresosMes: Number(mesActual.ingresos),
        mensual,
        resumenHoy,
        resumenMes,
        indicadores: {
            revpar: revparAdr.revpar,
            adr: revparAdr.adr,
            ingresoHabitacionesMes: revparAdr.ingresoTotal,
            nochesVendidasMes: revparAdr.nochesVendidas,
            densidadDemanda: densidadDemanda.densidad,
            picoDemanda: densidadDemanda.pico,
            reservasMes: densidadDemanda.totalMes,
            tasaCancelacion: tasaCancelacion.tasa,
            totalCanceladasMes: tasaCancelacion.totalCanceladas,
            totalReservasMes: tasaCancelacion.totalReservas,
            tmcrSegundos: tmcr.tmcrSegundos,
            tmcrEtiqueta: tmcr.tmcrEtiqueta,
            reservasConTmcr: tmcr.reservasConTmcr,
            mesReferencia: `${MESES[month - 1]} ${year}`,
        },
    };
};

const countDaysInclusive = (desde, hasta) => {
    const start = new Date(`${desde}T00:00:00`);
    const end = new Date(`${hasta}T00:00:00`);
    return Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1;
};

const resolveRangoFechas = async (desde, hasta) => {
    if (desde && hasta) {
        const from = desde <= hasta ? desde : hasta;
        const to = desde <= hasta ? hasta : desde;
        return { from, to, sinFiltro: false };
    }

    if (desde || hasta) {
        const d = desde || hasta;
        return { from: d, to: d, sinFiltro: false };
    }

    const [[bounds]] = await pool.query(
        `
        SELECT
            MIN(fecha_reserva) AS minFecha,
            MAX(fecha_reserva) AS maxFecha
        FROM reserva
        `
    );

    if (!bounds?.minFecha) {
        const today = new Date().toISOString().slice(0, 10);
        return { from: today, to: today, sinFiltro: true };
    }

    return {
        from: toDateStr(bounds.minFecha),
        to: toDateStr(bounds.maxFecha),
        sinFiltro: true,
    };
};

export const getIngresosPorRango = async (desde, hasta) => {
    const { from, to, sinFiltro } = await resolveRangoFechas(desde, hasta);

    const [rows] = await pool.query(
        `
        SELECT
            DATE(fecha_reserva) AS fecha,
            COUNT(*) AS cantidad,
            COALESCE(SUM(total), 0) AS total
        FROM reserva
        WHERE estado IN ('confirmada', 'completada')
          AND fecha_reserva >= ?
          AND fecha_reserva <= ?
        GROUP BY DATE(fecha_reserva)
        ORDER BY total DESC, fecha ASC
        `,
        [from, to]
    );

    const [reservaRows] = await pool.query(
        `
        SELECT
            r.id_reserva AS id,
            r.codigo_reserva AS codigo,
            r.total,
            c.nombre AS nombre_cliente,
            GROUP_CONCAT(
                DISTINCT CONCAT('Hab. ', h.numero, ' · ', th.nombre)
                ORDER BY h.numero
                SEPARATOR ', '
            ) AS habitacion_nombre
        FROM reserva r
        INNER JOIN cliente c ON c.id_cliente = r.id_cliente
        LEFT JOIN reserva_habitacion rh ON rh.id_reserva = r.id_reserva
        LEFT JOIN habitacion h ON h.id_habitacion = rh.id_habitacion
        LEFT JOIN tipo_habitacion th ON th.id_tipo = h.id_tipo
        WHERE r.estado != 'cancelada'
          AND r.fecha_reserva >= ?
          AND r.fecha_reserva <= ?
        GROUP BY r.id_reserva, r.codigo_reserva, r.total, c.nombre
        ORDER BY r.fecha_reserva DESC, r.id_reserva DESC
        `,
        [from, to]
    );

    const reservas = reservaRows.map((row) => ({
        id: row.id,
        codigo: row.codigo,
        nombre_cliente: row.nombre_cliente,
        habitacion_nombre: row.habitacion_nombre || '—',
        total: Math.round(Number(row.total) * 100) / 100,
    }));

    const ingresosPorDia = rows.map((row) => ({
        fecha: toDateStr(row.fecha),
        cantidad: Number(row.cantidad),
        total: Math.round(Number(row.total) * 100) / 100,
    }));

    const ingresoTotal = ingresosPorDia.reduce((sum, d) => sum + d.total, 0);
    const diasEnRango = countDaysInclusive(from, to);
    const diasConIngreso = ingresosPorDia.length;

    const totalesReserva = reservas.map((r) => r.total);
    const ingresoMaximo = totalesReserva.length > 0 ? Math.max(...totalesReserva) : 0;
    const ingresoMinimo = totalesReserva.length > 0 ? Math.min(...totalesReserva) : 0;
    const ingresoPromedio = diasEnRango > 0
        ? Math.round((ingresoTotal / diasEnRango) * 100) / 100
        : 0;

    const top3Dias = ingresosPorDia.slice(0, 3);

    return {
        desde: from,
        hasta: to,
        sinFiltroFecha: sinFiltro,
        ingresoMaximo,
        ingresoMinimo,
        ingresoPromedio,
        ingresoTotal,
        diasEnRango,
        diasConIngreso,
        totalReservas: reservas.length,
        top3Dias,
        ingresosPorDia,
        reservas,
    };
};

export const getCancelacionesPorRango = async (desde, hasta) => {
    const { from, to, sinFiltro } = await resolveRangoFechas(desde, hasta);

    const [[totales]] = await pool.query(
        `
        SELECT COUNT(*) AS total
        FROM reserva
        WHERE fecha_reserva >= ?
          AND fecha_reserva <= ?
        `,
        [from, to]
    );

    const [[canceladas]] = await pool.query(
        `
        SELECT
            COUNT(*) AS total,
            COALESCE(SUM(total), 0) AS monto
        FROM reserva
        WHERE estado = 'cancelada'
          AND fecha_reserva >= ?
          AND fecha_reserva <= ?
        `,
        [from, to]
    );

    const [filas] = await pool.query(
        `
        SELECT
            r.id_reserva AS id,
            r.codigo_reserva AS codigo,
            r.fecha_reserva,
            r.fecha_checkin AS check_in,
            r.fecha_checkout AS check_out,
            r.num_huespedes AS huespedes,
            r.total,
            r.estado,
            c.nombre AS nombre_cliente,
            c.email AS email_cliente,
            COALESCE(can.motivo, 'Sin motivo registrado') AS motivo,
            can.fecha AS fecha_cancelacion,
            GROUP_CONCAT(DISTINCT th.nombre ORDER BY th.nombre SEPARATOR ', ') AS habitacion_nombre
        FROM reserva r
        INNER JOIN cliente c ON c.id_cliente = r.id_cliente
        LEFT JOIN cancelacion can ON can.id_reserva = r.id_reserva
        LEFT JOIN reserva_habitacion rh ON rh.id_reserva = r.id_reserva
        LEFT JOIN habitacion h ON h.id_habitacion = rh.id_habitacion
        LEFT JOIN tipo_habitacion th ON th.id_tipo = h.id_tipo
        WHERE r.estado = 'cancelada'
          AND r.fecha_reserva >= ?
          AND r.fecha_reserva <= ?
        GROUP BY r.id_reserva, can.id_cancelacion
        ORDER BY r.fecha_reserva DESC, r.id_reserva DESC
        `,
        [from, to]
    );

    const [motivos] = await pool.query(
        `
        SELECT
            COALESCE(NULLIF(TRIM(can.motivo), ''), 'Sin motivo registrado') AS motivo,
            COUNT(*) AS total
        FROM reserva r
        LEFT JOIN cancelacion can ON can.id_reserva = r.id_reserva
        WHERE r.estado = 'cancelada'
          AND r.fecha_reserva >= ?
          AND r.fecha_reserva <= ?
        GROUP BY COALESCE(NULLIF(TRIM(can.motivo), ''), 'Sin motivo registrado')
        ORDER BY total DESC, motivo ASC
        LIMIT 3
        `,
        [from, to]
    );

    const totalReservas = Number(totales.total);
    const totalCanceladas = Number(canceladas.total);
    const montoNoCobrado = Math.round(Number(canceladas.monto) * 100) / 100;
    const tasaCancelacion = totalReservas > 0
        ? Math.round((totalCanceladas / totalReservas) * 10000) / 100
        : 0;

    const reservasCanceladas = filas.map((row) => ({
        id: row.id,
        codigo: row.codigo,
        fecha_reserva: toDateStr(row.fecha_reserva),
        check_in: toDateStr(row.check_in),
        check_out: toDateStr(row.check_out),
        huespedes: row.huespedes,
        total: Math.round(Number(row.total) * 100) / 100,
        estado: row.estado,
        nombre_cliente: row.nombre_cliente,
        email_cliente: row.email_cliente,
        habitacion_nombre: row.habitacion_nombre,
        motivo: row.motivo,
        fecha_cancelacion: toDateStr(row.fecha_cancelacion),
    }));

    const top3Motivos = motivos.map((m) => ({
        motivo: m.motivo,
        total: Number(m.total),
        pct: totalCanceladas > 0
            ? Math.round((Number(m.total) / totalCanceladas) * 100)
            : 0,
    }));

    return {
        desde: from,
        hasta: to,
        sinFiltroFecha: sinFiltro,
        totalCanceladas,
        montoNoCobrado,
        tasaCancelacion,
        totalReservas,
        reservasCanceladas,
        top3Motivos,
    };
};
