/**
 * Grades typed answers on the device exactly like the server's
 * TextAnswerChecker and AnswerEvaluator. The server grades again when the
 * answers arrive, so a change there has to be made here too.
 */
const MAX_READINGS = 64;
const IRREGULAR = { "can't": ['can not'], cannot: ['can not'], "won't": ['will not'], "shan't": ['shall not'], "let's": ['let us'], "i'm": ['i am'], ok: ['okay'] };
const CONTRACTS_WITH_S = new Set(['he', 'she', 'it', 'that', 'this', 'there', 'here', 'what', 'who', 'where', 'when', 'why', 'how', 'everything', 'something', 'nothing', 'everyone', 'someone']);

function tokenize(text) {
  const chars = (text ?? '').normalize('NFKC').toLowerCase();
  let result = '';
  for (let i = 0; i < chars.length; i += 1) {
    const c = /[‘’ʼ`]/.test(chars[i]) ? "'" : chars[i];
    const isInNumber = /[.,:]/.test(c) && /\d/.test(chars[i - 1] ?? '') && /\d/.test(chars[i + 1] ?? '');
    result += /[\p{L}\p{Nd}'%/+#]/u.test(c) || isInNumber ? c : ' ';
  }
  return result.split(' ').map((t) => t.replace(/^'+|'+$/g, '')).filter(Boolean);
}

function expand(token) {
  if (Object.hasOwn(IRREGULAR, token)) return IRREGULAR[token];
  const at = token.lastIndexOf("'");
  if (at <= 0) return [token];
  const stem = token.slice(0, at);
  switch (token.slice(at)) {
    case "'t": return stem.endsWith('n') ? [`${stem.slice(0, -1)} not`] : [token];
    case "'re": return [`${stem} are`];
    case "'ve": return [`${stem} have`];
    case "'ll": return [`${stem} will`];
    case "'d": return [`${stem} would`, `${stem} had`, `${stem} did`];
    case "'s": return CONTRACTS_WITH_S.has(stem) ? [`${stem} is`, `${stem} has`, `${stem} does`, token] : [token];
    default: return [token];
  }
}

function readings(text) {
  const tokens = tokenize(text);
  if (!tokens.length) return [];
  return tokens.reduce((all, token) => all.flatMap((r) => expand(token).map((o) => (r ? `${r} ${o}` : o))).slice(0, MAX_READINGS), ['']);
}

function isOneEditApart(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  let endA = a.length;
  let endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) { endA -= 1; endB -= 1; }
  const restA = a.slice(start, endA);
  const restB = b.slice(start, endB);
  return (restA.length === 2 && restB.length === 2 && restA[0] === restB[1] && restA[1] === restB[0]) || (restA.length <= 1 && restB.length <= 1);
}

const simple = (text) => (text ?? '').trim().split(/ +/).join(' ').toLowerCase();

export function matches(response, expected) {
  if (simple(response) && simple(response) === simple(expected)) return true;
  const right = new Set(readings(expected));
  return readings(response).some((r) => right.has(r));
}

export function isNearMiss(response, expected) {
  const given = tokenize(response);
  const target = tokenize(expected);
  if (!given.length || given.length !== target.length) return false;
  const different = given.map((g, i) => [g, target[i]]).filter(([g, t]) => g !== t);
  return different.length === 1 && different[0][1].length >= 4 && isOneEditApart(...different[0]);
}

/**
 * @param {{word: string[], inSentences: string[]}} accepted from the download
 * @param {{exercise: string, response?: string, rating?: string}} answer
 */
export function grade(accepted, { exercise, response, rating }) {
  if (exercise === 'Flashcard') return { isCorrect: rating !== 'Again', isAlmost: false };
  const forms = exercise === 'FillGap' ? [...accepted.word, ...accepted.inSentences] : accepted.word;
  const isCorrect = forms.some((f) => matches(response, f));
  return { isCorrect, isAlmost: !isCorrect && forms.some((f) => isNearMiss(response, f)) };
}
