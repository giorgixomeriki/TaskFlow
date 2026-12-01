import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import { getVocabularyTopics } from '../services/englishVocabularyService';
import { getMatchingCandidates, completeMatchingRound, getMatchingStats } from '../services/englishMatchingService';

const MODES = [
  { value: 'EnglishToGeorgian', label: 'English → Georgian' },
  { value: 'EnglishToEnglish', label: 'English → English' },
  { value: 'Mixed', label: 'Mixed' },
];

const SOURCES = [
  { value: 'All', label: 'All Vocabulary' },
  { value: 'Deck', label: 'Words in My Deck' },
  { value: 'Weak', label: 'Weak Words' },
  { value: 'Recent', label: 'Recently Added' },
  { value: 'Random', label: 'Random' },
];

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];
const PAIR_COUNTS = [5, 10, 15, 20];

function shuffle(array) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function meaningFor(word, mode) {
  if (mode === 'EnglishToGeorgian') return word.georgianTranslation;
  if (mode === 'EnglishToEnglish') return word.englishDefinition;
  return Math.random() < 0.5 ? word.georgianTranslation : word.englishDefinition;
}

function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function buildBoard(words, mode) {
  return {
    left: shuffle(words.map((w) => ({ id: w.id, text: w.displayWord }))),
    right: shuffle(words.map((w) => ({ id: w.id, text: meaningFor(w, mode) }))),
  };
}

const selectStyle = {
  padding: '9px 12px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: 'var(--bg)',
  color: 'var(--text)',
  fontSize: '0.85rem',
};

const fieldLabelStyle = { fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6, display: 'block' };

function SetupScreen({ onStart, starting, error, stats }) {
  const [mode, setMode] = useState('EnglishToGeorgian');
  const [source, setSource] = useState('All');
  const [level, setLevel] = useState('');
  const [topic, setTopic] = useState('');
  const [pairCount, setPairCount] = useState(10);
  const [topics, setTopics] = useState([]);

  useEffect(() => { getVocabularyTopics().then(setTopics).catch(() => setTopics([])); }, []);

  const isRandom = source === 'Random';

  return (
    <div style={{ maxWidth: 640, margin: '0 auto' }}>
      {stats && stats.totalRounds > 0 && (
        <div style={{ display: 'flex', gap: 16, justifyContent: 'center', flexWrap: 'wrap', marginBottom: 24, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          <span>{stats.totalRounds} quiz{stats.totalRounds === 1 ? '' : 'zes'} played</span>
          <span>{stats.accuracyPercent}% accuracy</span>
          <span>Best: {stats.bestScorePercent}%</span>
        </div>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 22 }}>
        <div style={{ marginBottom: 18 }}>
          <label style={fieldLabelStyle}>Mode</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {MODES.map((m) => (
              <button
                key={m.value}
                onClick={() => setMode(m.value)}
                style={{
                  padding: '8px 14px',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${mode === m.value ? 'var(--primary-light)' : 'var(--border)'}`,
                  background: mode === m.value ? 'rgba(99,102,241,0.14)' : 'transparent',
                  color: mode === m.value ? 'var(--primary-light)' : 'var(--text)',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  fontWeight: mode === m.value ? 700 : 400,
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={fieldLabelStyle}>Pairs per round</label>
          <div style={{ display: 'flex', gap: 8 }}>
            {PAIR_COUNTS.map((n) => (
              <button
                key={n}
                onClick={() => setPairCount(n)}
                style={{
                  padding: '8px 16px',
                  borderRadius: 'var(--radius-md)',
                  border: `1px solid ${pairCount === n ? 'var(--primary-light)' : 'var(--border)'}`,
                  background: pairCount === n ? 'rgba(99,102,241,0.14)' : 'transparent',
                  color: pairCount === n ? 'var(--primary-light)' : 'var(--text)',
                  cursor: 'pointer',
                  fontSize: '0.85rem',
                  fontWeight: pairCount === n ? 700 : 400,
                }}
              >
                {n}
              </button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom: 18 }}>
          <label style={fieldLabelStyle}>Practice from</label>
          <select value={source} onChange={(e) => setSource(e.target.value)} style={{ ...selectStyle, width: '100%' }}>
            {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 12, marginBottom: 22, opacity: isRandom ? 0.5 : 1 }}>
          <div style={{ flex: 1 }}>
            <label style={fieldLabelStyle}>CEFR level</label>
            <select value={level} onChange={(e) => setLevel(e.target.value)} disabled={isRandom} style={{ ...selectStyle, width: '100%' }}>
              <option value="">All levels</option>
              {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label style={fieldLabelStyle}>Topic</label>
            <select value={topic} onChange={(e) => setTopic(e.target.value)} disabled={isRandom} style={{ ...selectStyle, width: '100%' }}>
              <option value="">All topics</option>
              {topics.map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
            </select>
          </div>
        </div>

        {error && <p style={{ color: 'var(--danger)', fontSize: '0.85rem', marginBottom: 14 }}>{error}</p>}

        <button
          className="btn-gradient"
          style={{ width: '100%' }}
          disabled={starting}
          onClick={() => onStart({ mode, source, level: isRandom ? '' : level, topic: isRandom ? '' : topic, pairCount })}
        >
          {starting ? 'Loading words…' : 'Start Matching Quiz'}
        </button>
      </div>
    </div>
  );
}

function ItemButton({ item, isSelected, isMatched, feedback, onClick, side }) {
  let borderColor = 'var(--border)';
  let background = 'var(--surface)';
  let color = 'var(--text)';

  if (isMatched) {
    borderColor = 'var(--success)';
    background = 'rgba(16,185,129,0.08)';
    color = 'var(--text-muted)';
  } else if (feedback && feedback.ids.includes(item.id)) {
    borderColor = feedback.correct ? 'var(--success)' : 'var(--danger)';
    background = feedback.correct ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)';
  } else if (isSelected) {
    borderColor = 'var(--primary-light)';
    background = 'rgba(99,102,241,0.14)';
  }

  return (
    <button
      onClick={() => onClick(item.id, side)}
      disabled={isMatched}
      style={{
        width: '100%',
        textAlign: 'left',
        padding: '12px 14px',
        borderRadius: 'var(--radius-md)',
        border: `1.5px solid ${borderColor}`,
        background,
        color,
        cursor: isMatched ? 'default' : 'pointer',
        fontSize: '0.86rem',
        marginBottom: 8,
        transition: 'all 0.15s ease',
      }}
    >
      {item.text}
    </button>
  );
}

function PlayScreen({ words, mode, elapsedSeconds, onRoundComplete }) {
  const [board] = useState(() => buildBoard(words, mode));
  const [matchedIds, setMatchedIds] = useState(() => new Set());
  const [selectedLeftId, setSelectedLeftId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const incorrectCountsRef = useRef({});
  const feedbackTimeoutRef = useRef(null);

  useEffect(() => () => { if (feedbackTimeoutRef.current) clearTimeout(feedbackTimeoutRef.current); }, []);

  const handleClick = (id, side) => {
    if (matchedIds.has(id) || feedback) return;

    if (side === 'left') {
      setSelectedLeftId(id);
      return;
    }

    // Right-side click with no left selection yet — ignore.
    if (!selectedLeftId) return;

    const isCorrect = selectedLeftId === id;

    if (isCorrect) {
      setFeedback({ ids: [selectedLeftId, id], correct: true });
      feedbackTimeoutRef.current = setTimeout(() => {
        setFeedback(null);
        setMatchedIds((prev) => {
          const next = new Set(prev);
          next.add(id);
          if (next.size === words.length) {
            onRoundComplete(incorrectCountsRef.current);
          }
          return next;
        });
        setSelectedLeftId(null);
      }, 350);
    } else {
      incorrectCountsRef.current[selectedLeftId] = (incorrectCountsRef.current[selectedLeftId] || 0) + 1;
      setFeedback({ ids: [selectedLeftId, id], correct: false });
      feedbackTimeoutRef.current = setTimeout(() => {
        setFeedback(null);
        setSelectedLeftId(null);
      }, 550);
    }
  };

  const remaining = words.length - matchedIds.size;

  return (
    <div style={{ maxWidth: 780, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, flexWrap: 'wrap', gap: 8 }}>
        <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{remaining} pair{remaining === 1 ? '' : 's'} left</p>
        <p style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>
          {formatDuration(elapsedSeconds)}
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
        <div>
          {board.left.map((item) => (
            <ItemButton
              key={item.id}
              item={item}
              side="left"
              isSelected={selectedLeftId === item.id}
              isMatched={matchedIds.has(item.id)}
              feedback={feedback}
              onClick={handleClick}
            />
          ))}
        </div>
        <div>
          {board.right.map((item, i) => (
            <ItemButton
              key={`${item.id}-${i}`}
              item={item}
              side="right"
              isSelected={false}
              isMatched={matchedIds.has(item.id)}
              feedback={feedback}
              onClick={handleClick}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

function ResultsScreen({ result, mistakeWords, onPlayAgain, onPracticeMistakes, onBack }) {
  return (
    <div style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
      <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text)', marginBottom: 6 }}>
        {result.matchedCount} / {result.totalPairs} matched
      </h2>
      <p style={{ fontSize: '1rem', color: result.scorePercent >= 70 ? 'var(--success)' : 'var(--warning)', fontWeight: 700, marginBottom: 18 }}>
        Accuracy: {result.scorePercent}%
      </p>

      <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginBottom: 24, flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>{formatDuration(result.durationSeconds)}</p>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Time</p>
        </div>
        <div>
          <p style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)' }}>{result.incorrectAttempts}</p>
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Mistakes</p>
        </div>
      </div>

      {mistakeWords.length > 0 && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 16, marginBottom: 24, textAlign: 'left' }}>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Words you struggled with
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {mistakeWords.map((w) => (
              <div key={w.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                <span style={{ color: 'var(--text)' }}>{w.displayWord}</span>
                <span style={{ color: 'var(--warning)' }}>{w.incorrectAttemptCount} miss{w.incorrectAttemptCount === 1 ? '' : 'es'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn-gradient" onClick={onPlayAgain}>Play Again</button>
        {mistakeWords.length >= 2 && (
          <button
            onClick={onPracticeMistakes}
            style={{ padding: '10px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer' }}
          >
            Practice Mistakes ({mistakeWords.length})
          </button>
        )}
        <button
          onClick={onBack}
          style={{ padding: '10px 16px', borderRadius: 'var(--radius-md)', border: 'none', background: 'transparent', color: 'var(--text-muted)', cursor: 'pointer' }}
        >
          Back to Vocabulary
        </button>
      </div>
    </div>
  );
}

export default function VocabularyMatchingPage() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState('setup'); // setup | playing | results
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [roundConfig, setRoundConfig] = useState(null); // { mode, source, level, topic, pairCount }
  const [words, setWords] = useState([]);
  const [result, setResult] = useState(null);
  const [mistakeWords, setMistakeWords] = useState([]);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startTimeRef = useRef(null);
  const wordsByIdRef = useRef({});

  const refreshStats = useCallback(() => { getMatchingStats().then(setStats).catch(() => {}); }, []);
  useEffect(() => { refreshStats(); }, [refreshStats]);

  useEffect(() => {
    if (phase !== 'playing') return;
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  const beginRound = useCallback(async (config, poolWords) => {
    wordsByIdRef.current = Object.fromEntries(poolWords.map((w) => [w.id, w]));
    setRoundConfig(config);
    setWords(poolWords);
    startTimeRef.current = Date.now();
    setElapsedSeconds(0);
    setPhase('playing');
  }, []);

  const handleStart = async (config) => {
    setStarting(true);
    setError('');
    try {
      const candidates = await getMatchingCandidates({
        source: config.source, topic: config.topic, level: config.level, count: config.pairCount,
      });
      if (candidates.length < 2) {
        setError('Not enough vocabulary words match these filters. Try a broader selection.');
        return;
      }
      await beginRound(config, candidates);
    } catch {
      setError('Could not load words for this round. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  const handleRoundComplete = useCallback(async (incorrectCounts) => {
    const durationSeconds = Math.floor((Date.now() - startTimeRef.current) / 1000);
    const roundWords = words.map((w) => ({
      vocabularyWordId: w.id,
      incorrectAttemptCount: incorrectCounts[w.id] || 0,
    }));

    const mistakes = roundWords
      .filter((w) => w.incorrectAttemptCount > 0)
      .map((w) => ({ ...wordsByIdRef.current[w.vocabularyWordId], incorrectAttemptCount: w.incorrectAttemptCount }))
      .sort((a, b) => b.incorrectAttemptCount - a.incorrectAttemptCount);
    setMistakeWords(mistakes);

    try {
      const res = await completeMatchingRound({
        mode: roundConfig.mode,
        source: roundConfig.source,
        topicSlug: roundConfig.topic || null,
        level: roundConfig.level || null,
        pairCount: roundConfig.pairCount,
        durationSeconds,
        words: roundWords,
      });
      setResult(res);
      refreshStats();
    } catch {
      // Persistence failing shouldn't block the learner from seeing their result.
      const matchedCount = words.length;
      const incorrectAttempts = roundWords.reduce((sum, w) => sum + w.incorrectAttemptCount, 0);
      const total = matchedCount + incorrectAttempts;
      setResult({
        totalPairs: matchedCount,
        matchedCount,
        incorrectAttempts,
        scorePercent: total === 0 ? 0 : Math.round((100 * matchedCount) / total),
        durationSeconds,
      });
    }
    setPhase('results');
  }, [words, roundConfig, refreshStats]);

  const handlePlayAgain = () => handleStart(roundConfig);

  const handlePracticeMistakes = () => {
    beginRound(roundConfig, mistakeWords);
  };

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1000, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>Matching Quiz</h1>
        <button
          onClick={() => navigate('/english/vocabulary')}
          style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
        >
          Back to Vocabulary
        </button>
      </header>
      <EnglishConnectGate>
        {phase === 'setup' && (
          <SetupScreen onStart={handleStart} starting={starting} error={error} stats={stats} />
        )}
        {phase === 'playing' && (
          <PlayScreen
            key={words.map((w) => w.id).join(',')}
            words={words}
            mode={roundConfig.mode}
            elapsedSeconds={elapsedSeconds}
            onRoundComplete={handleRoundComplete}
          />
        )}
        {phase === 'results' && result && (
          <ResultsScreen
            result={result}
            mistakeWords={mistakeWords}
            onPlayAgain={handlePlayAgain}
            onPracticeMistakes={handlePracticeMistakes}
            onBack={() => navigate('/english/vocabulary')}
          />
        )}
      </EnglishConnectGate>
    </div>
  );
}
