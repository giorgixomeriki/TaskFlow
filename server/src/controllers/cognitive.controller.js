'use strict';

const svc = require('../services/cognitive.service');

const getDashboard       = async (req, res, next) => { try { res.json(await svc.getDashboard(req.user.id)); } catch (e) { next(e); } };
const saveEnergy         = async (req, res, next) => { try { res.json(await svc.saveEnergy(req.user.id, req.body.level)); } catch (e) { next(e); } };
const updateMode         = async (req, res, next) => { try { res.json(await svc.updateMode(req.user.id, req.body.mode)); } catch (e) { next(e); } };
const createDeepWork     = async (req, res, next) => { try { res.status(201).json(await svc.createDeepWorkSession(req.user.id, req.body.duration)); } catch (e) { next(e); } };
const getWeeklyAnalytics = async (req, res, next) => { try { res.json(await svc.getWeeklyAnalytics(req.user.id)); } catch (e) { next(e); } };
const getMonthlyProgress = async (req, res, next) => { try { res.json(await svc.getMonthlyProgress(req.user.id)); } catch (e) { next(e); } };

module.exports = { getDashboard, saveEnergy, updateMode, createDeepWork, getWeeklyAnalytics, getMonthlyProgress };
