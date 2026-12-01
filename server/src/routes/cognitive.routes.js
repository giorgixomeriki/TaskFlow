'use strict';

const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/cognitive.controller');

const router = Router();
router.use(authenticate);

router.get('/dashboard',         ctrl.getDashboard);
router.post('/energy',           ctrl.saveEnergy);
router.patch('/profile/mode',    ctrl.updateMode);
router.post('/deep-work/session', ctrl.createDeepWork);
router.get('/analytics/weekly',  ctrl.getWeeklyAnalytics);
router.get('/progress/monthly',  ctrl.getMonthlyProgress);

module.exports = router;
