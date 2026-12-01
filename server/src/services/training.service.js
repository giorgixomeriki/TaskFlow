const prisma = require('../lib/prisma');

function todayUTC(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

// ── Question banks ────────────────────────────────────

const QA_QUESTIONS = {
  qa: [
    'What happens if the input is null or undefined?',
    'What if the API request times out after 30 seconds?',
    'What if the user cancels the operation mid-flow?',
    'What if two users submit the same form simultaneously?',
    'What if the database connection drops during a write?',
    'What if the file upload exceeds the size limit?',
    'What if the session token expires during a multi-step form?',
    'What if the user has JavaScript disabled?',
    'What if the third-party payment service returns a 503?',
    'What if the user refreshes the page during a transaction?',
  ],
  developer: [
    'What edge case breaks your current caching strategy?',
    'What happens when your queue exceeds memory limits?',
    'How does your code behave with an empty dataset?',
    'What if a dependency returns an unexpected data type?',
    'What happens if two async operations complete out of order?',
    'What if a user provides a string where an integer is expected?',
    'What are the failure modes of your retry logic?',
    'What happens at integer overflow boundaries?',
    'How does your pagination handle the last page with zero results?',
    'What if the environment variable is missing in production?',
  ],
  founder: [
    'What if your top acquisition channel drops 50% overnight?',
    'What if a key team member leaves during a critical sprint?',
    'What if a competitor ships your roadmap feature first?',
    'What if your primary data provider changes pricing?',
    'What if regulators require a 6-month compliance hold?',
    'What if churn doubles without an obvious cause?',
    'What if your MVP assumption turns out to be wrong?',
    'What if investors ask for a 30% valuation cut?',
    'What if a critical bug goes to production on launch day?',
    'What if your target user has a different job-to-be-done?',
  ],
  student: [
    'What are the boundary conditions for this algorithm?',
    'Can you explain this concept without using jargon?',
    'What real-world problem does this formula solve?',
    'What would break if one assumption in this proof is wrong?',
    'How does this topic connect to what you studied last week?',
    'What would you test first to validate your understanding?',
    'What is the simplest possible example of this concept?',
    'Where does this approach fail or have limitations?',
    'How would you explain this to someone with no background?',
    'What question would appear on an exam about this topic?',
  ],
};

const STARTUP_SCENARIOS = {
  qa: [
    'Conversion dropped 20% after the last release. Walk through your debugging process.',
    'An insurer rejects integration with your platform. How do you proceed?',
    'Offer ranking logic breaks silently and users see irrelevant results. What is your response?',
    'A critical test suite passes but prod is failing. How do you triage?',
    'User reports data loss but logs show no error. What do you investigate?',
  ],
  developer: [
    'Your CI/CD pipeline takes 45 minutes per deploy. How do you fix it?',
    'A microservice is causing cascading failures. What is your mitigation strategy?',
    'Your database query times out under 10x normal load. How do you optimize?',
    'A security audit finds a SQL injection vector. How do you patch and prevent recurrence?',
    'A third-party API your system depends on is being deprecated in 30 days. What do you do?',
  ],
  founder: [
    'Your conversion dropped 20% after a pricing change. How do you respond?',
    'A major enterprise client demands a custom feature that is not on your roadmap. How do you decide?',
    'You have 90 days of runway left. What are your options?',
    'A viral tweet calls out a bug in your product. How do you handle it publicly and internally?',
    'Two co-founders disagree on product direction. How do you resolve it?',
  ],
  student: [
    'You have 3 exams in one week and limited time. How do you prioritize?',
    'You do not understand a core concept two days before an exam. What is your plan?',
    'Your study group disagrees on the answer to a practice problem. How do you resolve it?',
    'You are behind on a project with a hard deadline. What do you cut and what do you keep?',
    'You realize your notes from a lecture are incomplete. How do you recover the information?',
  ],
};

// Rotate questions based on user's total log count
async function getQaQuestion(userId) {
  const profile = await prisma.cognitiveProfile.findUnique({ where: { userId } });
  const mode = profile?.mode || 'qa';
  const bank = QA_QUESTIONS[mode] || QA_QUESTIONS.qa;

  const count = await prisma.qaThinkingLog.count({ where: { userId } });
  const question = bank[count % bank.length];

  return { question, mode, questionIndex: count % bank.length, total: bank.length };
}

async function saveQaAnswer(userId, question, answer) {
  const log = await prisma.qaThinkingLog.create({
    data: { userId, question, answer, source: 'trainer_generated' },
  });

  // Increment mathProblems counter in today's metrics (tracks trainer activity)
  const today = todayUTC();
  await prisma.dailyCognitiveMetrics.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, mathProblems: 1, source: 'system_generated' },
    update: { mathProblems: { increment: 1 } },
  });

  return log;
}

async function getStartupScenario(userId) {
  const profile = await prisma.cognitiveProfile.findUnique({ where: { userId } });
  const mode = profile?.mode || 'qa';
  const bank = STARTUP_SCENARIOS[mode] || STARTUP_SCENARIOS.qa;

  const count = await prisma.startupDecisionLog.count({ where: { userId } });
  const scenario = bank[count % bank.length];

  return { scenario, mode, scenarioIndex: count % bank.length, total: bank.length };
}

async function saveStartupDecision(userId, scenario, decision) {
  const log = await prisma.startupDecisionLog.create({
    data: { userId, scenario, decision, source: 'trainer_generated' },
  });

  // Increment startupDecisions counter in today's metrics
  const today = todayUTC();
  await prisma.dailyCognitiveMetrics.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, startupDecisions: 1, source: 'system_generated' },
    update: { startupDecisions: { increment: 1 } },
  });

  return log;
}

async function saveMemorySession(userId, exerciseType, score, accuracy = null, durationSeconds = null) {
  const today = todayUTC();
  const session = await prisma.workingMemorySession.create({
    data: {
      userId,
      exerciseType,
      score: Number(score),
      accuracy: accuracy != null ? Number(accuracy) : null,
      durationSeconds: durationSeconds != null ? Number(durationSeconds) : null,
      source: 'trainer_generated',
    },
  });

  // Increment mathProblems as a proxy for memory training activity
  await prisma.dailyCognitiveMetrics.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, mathProblems: 1, source: 'system_generated' },
    update: { mathProblems: { increment: 1 } },
  });

  return session;
}

// ── Memory exercise config ─────────────────────────────

const TYPING_SENTENCES = [
  'The quick brown fox jumps over the lazy dog near the riverbank on a warm summer afternoon.',
  'She packed her seven versioned boxes before the judges came to inspect the final quiz results.',
  'How vexingly quick daft zebras jump when confronted by the park ranger at closing time.',
  'Pack my box with five dozen liquor jugs and make sure each one is sealed properly before shipping.',
  'The five boxing wizards jump quickly over the fence to retrieve their lost equipment.',
  'Sphinx of black quartz judge my vow while the crowd watches in complete silence.',
  'Bright blue waves crashed against the rocky shore as the lighthouse keeper wrote in his journal.',
  'A journey of a thousand miles begins with a single step and the courage to take it.',
];

const VERBAL_WORDS = [
  'apple', 'river', 'lamp', 'cloud', 'mirror', 'forest', 'candle', 'bridge',
  'garden', 'stone', 'window', 'flame', 'tower', 'shadow', 'ocean', 'feather',
  'silver', 'copper', 'anchor', 'bottle', 'cradle', 'desert', 'engine', 'fabric',
  'globe', 'harbor', 'island', 'jungle', 'kernel', 'lantern', 'marble', 'needle',
  'oyster', 'palace', 'quartz', 'ribbon', 'saddle', 'tunnel', 'umbrella', 'valley',
  'walnut', 'xenon', 'yellow', 'zipper', 'barrel', 'canopy', 'diamond', 'ember',
  'fossil', 'glacier',
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getMemoryExerciseConfig(type) {
  switch (type) {
    case 'reaction_time':
      return { type, minDelayMs: 1000, maxDelayMs: 3000, rounds: 5 };
    case 'sequence_memory':
      return { type, gridSize: 3, startLength: 3, highlightMs: 500 };
    case 'aim_trainer':
      return { type, durationSeconds: 30, targetSize: 70 };
    case 'number_sequence':
    case 'number_memory':
      return { type, startLength: 4, displayMs: 800 };
    case 'verbal_memory':
      return { type, words: shuffle(VERBAL_WORDS) };
    case 'chimp_test':
      return { type, startTiles: 4, showMs: 1500 };
    case 'visual_memory':
      return { type, startGridSize: 3, startHighlighted: 3, showMs: 1500 };
    case 'typing_speed':
      return {
        type,
        sentence: TYPING_SENTENCES[Math.floor(Math.random() * TYPING_SENTENCES.length)],
        durationSeconds: 60,
      };
    default: {
      const err = new Error(`Unknown exercise type: ${type}`);
      err.status = 400;
      throw err;
    }
  }
}

module.exports = {
  getQaQuestion,
  saveQaAnswer,
  getStartupScenario,
  saveStartupDecision,
  saveMemorySession,
  getMemoryExerciseConfig,
};
