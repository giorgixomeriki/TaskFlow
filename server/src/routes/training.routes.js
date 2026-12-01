'use strict';

const { Router } = require('express');
const { authenticate } = require('../middlewares/auth.middleware');
const ctrl = require('../controllers/training.controller');

const router = Router();
router.use(authenticate);

router.get('/qa/question',       ctrl.getQaQuestion);
router.post('/qa/answer',        ctrl.submitQaAnswer);
router.get('/startup/question',  ctrl.getStartupScenario);
router.post('/startup/answer',   ctrl.submitDecision);
router.get('/memory/exercise',   ctrl.getMemoryExercise);
router.post('/memory/session',   ctrl.submitMemorySession);

module.exports = router;
