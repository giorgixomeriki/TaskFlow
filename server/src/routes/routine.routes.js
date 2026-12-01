'use strict';

const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/routine.controller');

const router = Router();
router.use(authenticate);

router.get('/today',    ctrl.getTodayRoutine);
router.post('/generate', ctrl.generateRoutine);

module.exports = router;
