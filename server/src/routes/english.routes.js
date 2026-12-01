'use strict';

const router           = require('express').Router();
const ctrl             = require('../controllers/english.controller');
const { authenticate } = require('../middlewares/auth.middleware');

router.use(authenticate);

/* Exchanges the caller's already-verified TaskFlow session for a PEC
   session on the one real English Coach account — see english.service.js. */
router.post('/bootstrap', ctrl.bootstrap);

module.exports = router;
