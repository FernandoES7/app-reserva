import * as StatsModel from '../models/Stats.js';

export const getDashboard = async (_req, res) => {
    try {
        const stats = await StatsModel.getDashboard();
        res.json({ ok: true, stats });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            ok: false,
            message: 'Error al obtener estadísticas',
            error: error.message,
        });
    }
};

export const getIngresos = async (req, res) => {
    const { desde, hasta } = req.query;

    try {
        const data = await StatsModel.getIngresosPorRango(desde || null, hasta || null);
        res.json({ ok: true, data });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            ok: false,
            message: 'Error al obtener ingresos por rango',
            error: error.message,
        });
    }
};

export const getCancelaciones = async (req, res) => {
    const { desde, hasta } = req.query;

    try {
        const data = await StatsModel.getCancelacionesPorRango(desde || null, hasta || null);
        res.json({ ok: true, data });
    } catch (error) {
        console.error(error);
        res.status(500).json({
            ok: false,
            message: 'Error al obtener estadísticas de cancelaciones',
            error: error.message,
        });
    }
};
