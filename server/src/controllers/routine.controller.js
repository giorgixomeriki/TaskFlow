'use strict';

const svc = require('../services/routine.service');

const getTodayRoutine = async (req, res, next) => {
  try {
    const routine = await svc.getTodayRoutine(req.user.id);
    if (!routine) return res.json(null);
    res.json({ ...routine, parsed: JSON.parse(routine.routineJSON) });
  } catch (e) { next(e); }
};

const generateRoutine = async (req, res, next) => {
  try { res.status(201).json(await svc.generateRoutine(req.user.id)); } catch (e) { next(e); }
};

module.exports = { getTodayRoutine, generateRoutine };
