const prisma = require('../lib/prisma');

function todayUTC(d = new Date()) {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

// Routine block templates keyed by mode
const ROUTINE_TEMPLATES = {
  qa: [
    { type: 'math', label: 'Math Block', description: 'Solve 5 mental arithmetic or logic problems', durationMin: 15 },
    { type: 'programming_logic', label: 'Programming Logic', description: 'Work through a debugging or algorithm challenge', durationMin: 30 },
    { type: 'qa_thinking', label: 'QA Thinking', description: 'Practice edge-case and boundary analysis', durationMin: 20 },
    { type: 'startup', label: 'Startup Analysis', description: 'Review one product decision or metrics scenario', durationMin: 15 },
    { type: 'reading', label: 'Reading Block', description: 'Read 10 pages of a technical or business book', durationMin: 20 },
  ],
  developer: [
    { type: 'math', label: 'Math Block', description: 'Practice algorithm complexity or discrete math', durationMin: 20 },
    { type: 'programming_logic', label: 'Code Review', description: 'Analyze and refactor a challenging code snippet', durationMin: 45 },
    { type: 'qa_thinking', label: 'Edge Case Training', description: 'Identify failure modes and defensive patterns', durationMin: 20 },
    { type: 'startup', label: 'Architecture Decision', description: 'Evaluate a system design trade-off', durationMin: 15 },
    { type: 'reading', label: 'Technical Reading', description: 'Read documentation, RFC, or engineering blog', durationMin: 20 },
  ],
  founder: [
    { type: 'math', label: 'Mental Math', description: 'Estimate unit economics or market sizing', durationMin: 15 },
    { type: 'programming_logic', label: 'Product Logic', description: 'Map a user journey or feature edge case', durationMin: 25 },
    { type: 'qa_thinking', label: 'Risk Analysis', description: 'Identify 3 failure scenarios for your current priority', durationMin: 20 },
    { type: 'startup', label: 'Decision Sprint', description: 'Make and record a key business decision', durationMin: 20 },
    { type: 'reading', label: 'Business Reading', description: 'Read 10 pages of a strategy or founder book', durationMin: 20 },
  ],
  student: [
    { type: 'math', label: 'Math Block', description: 'Solve practice problems from your current subject', durationMin: 30 },
    { type: 'programming_logic', label: 'Logic Exercises', description: 'Complete a logic puzzle or programming exercise', durationMin: 25 },
    { type: 'qa_thinking', label: 'Critical Thinking', description: 'Question assumptions in what you studied yesterday', durationMin: 15 },
    { type: 'startup', label: 'Application Block', description: 'Apply a concept you learned to a real scenario', durationMin: 15 },
    { type: 'reading', label: 'Study Reading', description: 'Active reading of textbook or course material', durationMin: 25 },
  ],
};

async function getTodayRoutine(userId) {
  const date = todayUTC();
  return prisma.dailyRoutine.findUnique({
    where: { userId_date: { userId, date } },
  });
}

async function generateRoutine(userId) {
  const date = todayUTC();

  // Get user's cognitive mode
  const profile = await prisma.cognitiveProfile.findUnique({ where: { userId } });
  const mode = profile?.mode || 'qa';

  const blocks = ROUTINE_TEMPLATES[mode] || ROUTINE_TEMPLATES.qa;

  // Upsert so calling generate twice is idempotent
  const routine = await prisma.dailyRoutine.upsert({
    where: { userId_date: { userId, date } },
    create: {
      userId,
      date,
      routineJSON: JSON.stringify({ mode, blocks, completedBlocks: [] }),
      source: 'auto_routine',
    },
    update: {
      routineJSON: JSON.stringify({ mode, blocks, completedBlocks: [] }),
      source: 'auto_routine',
    },
  });

  return { ...routine, parsed: { mode, blocks, completedBlocks: [] } };
}

module.exports = { getTodayRoutine, generateRoutine };
