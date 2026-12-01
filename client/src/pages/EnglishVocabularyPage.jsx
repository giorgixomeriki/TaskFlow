import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import EnglishConnectGate from '../components/EnglishConnectGate';
import LoadingSpinner from '../components/LoadingSpinner';
import VocabularyWordDetailView from '../components/VocabularyWordDetailView';
import { searchVocabulary, addWordToDeck } from '../services/englishVocabularyService';

function WordCard({ word, search, onAdd }) {
  const navigate = useNavigate();
  const inDeck = !!word.userState;

  const openDetail = () => {
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    const qs = query.toString();
    navigate(`/english/vocabulary/${word.id}${qs ? `?${qs}` : ''}`);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={openDetail}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openDetail(); } }}
      style={{
        background: 'var(--surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-md)',
        padding: '14px 16px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
        cursor: 'pointer',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div>
          <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text)' }}>{word.displayWord}</span>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginLeft: 8 }}>{word.partOfSpeech}</span>
        </div>
        <span
          style={{
            fontSize: '0.65rem',
            fontWeight: 700,
            color: 'var(--primary-light)',
            border: '1px solid var(--border)',
            borderRadius: 999,
            padding: '2px 8px',
          }}
        >
          {word.difficultyLevel}
        </span>
      </div>
      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{word.englishDefinition}</p>
      <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{word.georgianTranslation}</p>
      <div style={{ marginTop: 6 }}>
        {inDeck ? (
          <span style={{ fontSize: '0.72rem', color: 'var(--success)' }}>
            In deck · {word.userState.learningStatus}
          </span>
        ) : (
          <button
            onClick={(e) => { e.stopPropagation(); onAdd(word.id); }}
            style={{
              fontSize: '0.75rem',
              padding: '5px 12px',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--border)',
              background: 'transparent',
              color: 'var(--text)',
              cursor: 'pointer',
            }}
          >
            + Add to deck
          </button>
        )}
      </div>
    </div>
  );
}

function VocabularyBrowser() {
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [items, setItems] = useState([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (searchText) => {
    setLoading(true);
    setError('');
    try {
      const result = await searchVocabulary({ search: searchText || undefined, page: 1, pageSize: 40 });
      setItems(result.items);
      setTotalCount(result.totalCount);
      setAppliedSearch(searchText);
    } catch {
      setError('Could not load vocabulary.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(''); }, [load]);

  const handleAdd = async (wordId) => {
    await addWordToDeck(wordId);
    load(appliedSearch);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    load(search);
  };

  return (
    <div>
      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search vocabulary…"
          style={{
            flex: 1,
            padding: '10px 14px',
            borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--text)',
            fontSize: '0.9rem',
            outline: 'none',
          }}
        />
        <button type="submit" className="btn-gradient">Search</button>
      </form>

      {loading ? (
        <LoadingSpinner />
      ) : error ? (
        <p style={{ color: 'var(--danger)' }}>{error}</p>
      ) : (
        <>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            {totalCount} word{totalCount === 1 ? '' : 's'} in the library
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 12 }}>
            {items.map((w) => <WordCard key={w.id} word={w} search={appliedSearch} onAdd={handleAdd} />)}
          </div>
        </>
      )}
    </div>
  );
}

export default function EnglishVocabularyPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  return (
    <div style={{ padding: '28px 24px 48px', maxWidth: 1200, margin: '0 auto' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, flexWrap: 'wrap', gap: 12 }}>
        <h1 style={{ fontSize: '1.6rem', fontWeight: 800, color: 'var(--text)' }}>English Vocabulary</h1>
        {id ? (
          <button
            onClick={() => navigate('/english/vocabulary')}
            style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
          >
            Back to Vocabulary
          </button>
        ) : (
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => navigate('/english/progress')}
              style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
            >
              Progress
            </button>
            <button
              onClick={() => navigate('/english/vocabulary/matching')}
              style={{ padding: '9px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: 'transparent', color: 'var(--text)', cursor: 'pointer', fontSize: '0.85rem' }}
            >
              Matching Quiz
            </button>
            <button onClick={() => navigate('/english/review')} className="btn-gradient" style={{ padding: '9px 18px' }}>
              Review
            </button>
          </div>
        )}
      </header>
      <EnglishConnectGate>
        {id ? (
          <VocabularyWordDetailView
            key={id}
            id={id}
            search={searchParams.get('search') || ''}
            page={Number(searchParams.get('page')) || 1}
          />
        ) : (
          <VocabularyBrowser />
        )}
      </EnglishConnectGate>
    </div>
  );
}
