const prisma = require('../lib/prisma');

// UTC midnight for a given date (or today)
function todayUTC(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

// Upsert today's DailyCognitiveMetrics row, merging given data
async function upsertTodayMetrics(userId, data, source = 'system_generated') {
  const date = todayUTC();
  return prisma.dailyCognitiveMetrics.upsert({
    where: { userId_date: { userId, date } },
    create: { userId, date, source, ...data },
    update: data,
  });
}

// ── getDashboard ──────────────────────────────────────
async function getDashboard(userId) {
  const today = todayUTC();
  const [profile, metrics, deepWorkCount] = await Promise.all([
    prisma.cognitiveProfile.findUnique({ where: { userId } }),
    prisma.dailyCognitiveMetrics.findUnique({ where: { userId_date: { userId, date: today } } }),
    prisma.deepWorkSession.count({
      where: {
        userId,
        completed: true,
        date: { gte: today },
      },
    }),
  ]);

  return {
    profile: profile || { mode: 'qa' },
    metrics: metrics || {
      deepWorkMinutes: 0,
      mathProblems: 0,
      chessPuzzles: 0,
      readingPages: 0,
      startupDecisions: 0,
      energyLevel: 5,
    },
    deepWorkSessionsToday: deepWorkCount,
  };
}

// ── saveEnergy ────────────────────────────────────────
async function saveEnergy(userId, level) {
  const energyLevel = Math.min(10, Math.max(1, Number(level)));
  await upsertTodayMetrics(userId, { energyLevel }, 'manual');

  // Check last 3 days (including today) for low energy
  const threeDaysAgo = new Date(todayUTC());
  threeDaysAgo.setUTCDate(threeDaysAgo.getUTCDate() - 2);

  const recentMetrics = await prisma.dailyCognitiveMetrics.findMany({
    where: { userId, date: { gte: threeDaysAgo } },
    select: { energyLevel: true },
    orderBy: { date: 'desc' },
  });

  const recoverySuggestion =
    recentMetrics.length >= 3 && recentMetrics.every((m) => m.energyLevel < 6);

  return { energyLevel, recoverySuggestion };
}

// ── createDeepWorkSession ─────────────────────────────
async function createDeepWorkSession(userId, duration) {
  const mins = Number(duration);
  const [session] = await prisma.$transaction([
    prisma.deepWorkSession.create({
      data: { userId, duration: mins, completed: true, source: 'manual' },
    }),
  ]);

  // Increment deepWorkMinutes in today's metrics
  const today = todayUTC();
  await prisma.dailyCognitiveMetrics.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, deepWorkMinutes: mins, source: 'system_generated' },
    update: { deepWorkMinutes: { increment: mins } },
  });

  return session;
}

// ── getWeeklyAnalytics ────────────────────────────────
async function getWeeklyAnalytics(userId) {
  const sevenDaysAgo = new Date(todayUTC());
  sevenDaysAgo.setUTCDate(sevenDaysAgo.getUTCDate() - 6);

  const rows = await prisma.dailyCognitiveMetrics.findMany({
    where: { userId, date: { gte: sevenDaysAgo } },
    orderBy: { date: 'asc' },
  });

  const totals = rows.reduce(
    (acc, r) => ({
      deepWorkMinutes: acc.deepWorkMinutes + r.deepWorkMinutes,
      mathProblems: acc.mathProblems + r.mathProblems,
      readingPages: acc.readingPages + r.readingPages,
      startupDecisions: acc.startupDecisions + r.startupDecisions,
      energySum: acc.energySum + r.energyLevel,
    }),
    { deepWorkMinutes: 0, mathProblems: 0, readingPages: 0, startupDecisions: 0, energySum: 0 }
  );

  return {
    days: rows,
    totals: {
      deepWorkMinutes: totals.deepWorkMinutes,
      mathProblems: totals.mathProblems,
      readingPages: totals.readingPages,
      startupDecisions: totals.startupDecisions,
      avgEnergy: rows.length > 0 ? +(totals.energySum / rows.length).toFixed(1) : 0,
    },
  };
}

// ── getMonthlyProgress ────────────────────────────────
const PHASES = ['working_memory', 'deep_work', 'decision_speed', 'mental_models'];

async function getMonthlyProgress(userId) {
  let phase = await prisma.cognitiveProgressPhase.findUnique({ where: { userId } });

  if (!phase) {
    phase = await prisma.cognitiveProgressPhase.create({
      data: { userId, currentPhase: PHASES[0], source: 'system_generated' },
    });
  }

  // Determine phase index from months elapsed since startedAt
  const monthsElapsed = Math.floor(
    (Date.now() - new Date(phase.startedAt).getTime()) / (1000 * 60 * 60 * 24 * 30)
  );
  const phaseIndex = Math.min(monthsElapsed, PHASES.length - 1);
  const currentPhase = PHASES[phaseIndex];

  // Auto-update phase if it has progressed
  if (phase.currentPhase !== currentPhase) {
    phase = await prisma.cognitiveProgressPhase.update({
      where: { userId },
      data: { currentPhase },
    });
  }

  return {
    currentPhase,
    phaseIndex,
    phases: PHASES,
    startedAt: phase.startedAt,
    monthsElapsed,
  };
}

// ── updateMode ────────────────────────────────────────
async function updateMode(userId, mode) {
  const allowed = ['qa', 'developer', 'founder', 'student'];
  if (!allowed.includes(mode)) {
    const err = new Error('Invalid mode. Must be one of: ' + allowed.join(', '));
    err.status = 400;
    throw err;
  }
  return prisma.cognitiveProfile.upsert({
    where: { userId },
    create: { userId, mode },
    update: { mode },
  });
}

module.exports = {
  getDashboard,
  saveEnergy,
  createDeepWorkSession,
  getWeeklyAnalytics,
  getMonthlyProgress,
  updateMode,
};
