import api from './api';

export const getCognitiveDashboard  = ()           => api.get('/api/cognitive/dashboard').then(r => r.data);
export const saveEnergy             = (level)      => api.post('/api/cognitive/energy', { level }).then(r => r.data);
export const updateMode             = (mode)       => api.patch('/api/cognitive/profile/mode', { mode }).then(r => r.data);
export const startDeepWork          = (duration)   => api.post('/api/cognitive/deep-work/session', { duration }).then(r => r.data);
export const getWeeklyAnalytics     = ()           => api.get('/api/cognitive/analytics/weekly').then(r => r.data);
export const getMonthlyProgress     = ()           => api.get('/api/cognitive/progress/monthly').then(r => r.data);
export const getTodayRoutine        = ()           => api.get('/api/routine/today').then(r => r.data);
export const generateRoutine        = ()           => api.post('/api/routine/generate').then(r => r.data);
export const getQaQuestion          = ()           => api.get('/api/training/qa/question').then(r => r.data);
export const submitQaAnswer         = (q, a)       => api.post('/api/training/qa/answer', { question: q, answer: a }).then(r => r.data);
export const getStartupScenario     = ()           => api.get('/api/training/startup/question').then(r => r.data);
export const submitStartupDecision  = (s, d)       => api.post('/api/training/startup/answer', { scenario: s, decision: d }).then(r => r.data);
export const getMemoryExercise      = (type)               => api.get(`/api/training/memory/exercise?type=${type}`).then(r => r.data);
export const submitMemorySession    = (exerciseType, score, accuracy = null, durationSeconds = null) =>
  api.post('/api/training/memory/session', { exerciseType, score, accuracy, durationSeconds }).then(r => r.data);
