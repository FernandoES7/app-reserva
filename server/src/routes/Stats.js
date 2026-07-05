import { Router } from 'express';
import { getDashboard, getIngresos, getCancelaciones } from '../controllers/Stats.js';
import { verificarToken } from '../middlewares/Auth.js';
import { autorizarRoles } from '../middlewares/Roles.js';

const router = Router();

router.get(
    '/dashboard',
    verificarToken,
    autorizarRoles('admin', 'gerente', 'recepcion'),
    getDashboard
);

router.get(
    '/ingresos',
    verificarToken,
    autorizarRoles('admin', 'gerente', 'recepcion'),
    getIngresos
);

router.get(
    '/cancelaciones',
    verificarToken,
    autorizarRoles('admin', 'gerente', 'recepcion'),
    getCancelaciones
);

export default router;
