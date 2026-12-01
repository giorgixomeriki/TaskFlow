import axios from 'axios';

// SkillArena's .NET API, proxied under /api/learning. No auth — single local
// learner, see SkillArena.Domain.LocalLearner and the Fast-Merge identity notes.
const learningApi = axios.create({
  baseURL: '/api/learning',
  headers: { 'Content-Type': 'application/json' },
});

export default learningApi;
