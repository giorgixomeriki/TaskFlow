'use strict';

const svc = require('../services/training.service');

const getQaQuestion       = async (req, res, next) => { try { res.json(await svc.getQaQuestion(req.user.id)); } catch (e) { next(e); } };
const submitQaAnswer      = async (req, res, next) => { try { res.status(201).json(await svc.saveQaAnswer(req.user.id, req.body.question, req.body.answer)); } catch (e) { next(e); } };
const getStartupScenario  = async (req, res, next) => { try { res.json(await svc.getStartupScenario(req.user.id)); } catch (e) { next(e); } };
const submitDecision      = async (req, res, next) => { try { res.status(201).json(await svc.saveStartupDecision(req.user.id, req.body.scenario, req.body.decision)); } catch (e) { next(e); } };
const submitMemorySession = async (req, res, next) => {
  try {
    const { exerciseType, score, accuracy, durationSeconds } = req.body;
    res.status(201).json(await svc.saveMemorySession(req.user.id, exerciseType, score, accuracy, durationSeconds));
  } catch (e) { next(e); }
};

const getMemoryExercise = async (req, res, next) => {
  try { res.json(svc.getMemoryExerciseConfig(req.query.type)); } catch (e) { next(e); }
};

module.exports = { getQaQuestion, submitQaAnswer, getStartupScenario, submitDecision, submitMemorySession, getMemoryExercise };
