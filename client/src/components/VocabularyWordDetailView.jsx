import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import LoadingSpinner from './LoadingSpinner';
import { getVocabularyWordDetail, searchVocabulary, addWordToDeck } from '../services/englishVocabularyService';

// Matches the page size EnglishVocabularyPage's browse list fetches, so the
// window a word was clicked from lines up with the window Previous/Next walk.
const NAV_PAGE_SIZE = 40;

/**
 * Resolves Previous/Next across the whole filtered vocabulary list (not just
 * one page of it) by loading the current list page plus its neighbors and
 * stitching ids across the page boundary. Adapted from the standalone
 * Personal English Coach's useFilteredWordNav hook.
 */
function useVocabularyNav(search, page, currentId) {
  const [currentPage, setCurrentPage] = useState(null);
  const [prevPage, setPrevPage] = useState(null);
  const [nextPage, setNextPage] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setCurrentPage(null);
    searchVocabulary({ search: search || undefined, page, pageSize: NAV_PAGE_SIZE }).then((res) => {
      if (!cancelled) setCurrentPage(res);
    });
    return () => { cancelled = true; };
  }, [search, page]);

  useEffect(() => {
    let cancelled = false;
    if (page <= 1) {
      setPrevPage(null);
    } else {
      searchVocabulary({ search: search || undefined, page: page - 1, pageSize: NAV_PAGE_SIZE }).then((res) => {
        if (!cancelled) setPrevPage(res);
      });
    }
    return () => { cancelled = true; };
  }, [search, page]);

  useEffect(() => {
    let cancelled = false;
    searchVocabulary({ search: search || undefined, page: page + 1, pageSize: NAV_PAGE_SIZE }).then((res) => {
      if (!cancelled) setNextPage(res);
    });
    return () => { cancelled = true; };
  }, [search, page]);

  const items = currentPage?.items ?? [];
  const indexInPage = currentId ? items.findIndex((item) => item.id === currentId) : -1;
  const total = currentPage?.totalCount ?? 0;
  const position = indexInPage >= 0 ? (page - 1) * NAV_PAGE_SIZE + indexInPage + 1 : undefined;

  let previous;
  if (indexInPage > 0) {
    previous = { id: items[indexInPage - 1].id, page };
  } else if (indexInPage === 0 && page > 1) {
    const prevItems = prevPage?.items ?? [];
    const last = prevItems[prevItems.length - 1];
    if (last) previous = { id: last.id, page: page - 1 };
  }

  let next;
  if (indexInPage >= 0 && indexInPage < items.length - 1) {
    next = { id: items[indexInPage + 1].id, page };
  } else if (indexInPage === items.length - 1 && indexInPage >= 0) {
    const first = nextPage?.items?.[0];
    if (first) next = { id: first.id, page: page + 1 };
  }

  return { previous, next, position, total };
}

const navButtonStyle = (disabled) => ({
  padding: '7px 14px',
  borderRadius: 'var(--radius-md)',
  border: '1px solid var(--border)',
  background: disabled ? 'transparent' : 'var(--surface)',
  color: disabled ? 'var(--text-muted)' : 'var(--text)',
  cursor: disabled ? 'not-allowed' : 'pointer',
  fontSize: '0.82rem',
  opacity: disabled ? 0.5 : 1,
});

export default function VocabularyWordDetailView({ id, search, page }) {
  const navigate = useNavigate();
  const [word, setWord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);

  const nav = useVocabularyNav(search, page, id);

  const load = useCallback(() => {
    setLoading(true);
    getVocabularyWordDetail(id).then(setWord).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const goToWord = (target) => {
    if (!target) return;
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (target.page > 1) query.set('page', String(target.page));
    const qs = query.toString();
    navigate(`/english/vocabulary/${target.id}${qs ? `?${qs}` : ''}`);
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;

      const target = e.target;
      const isEditable = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
      if (isEditable) return;

      if (e.key === 'ArrowLeft') goToWord(nav.previous);
      else goToWord(nav.next);
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [nav.previous, nav.next, search]);

  const handleAdd = async () => {
    setAdding(true);
    try {
      await addWordToDeck(id);
      load();
    } finally {
      setAdding(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!word) return null;

  const inDeck = !!word.userState;

  return (
    <div style={{ maxWidth: 720, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {nav.position !== undefined && nav.total > 0 && (
            <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
              {nav.position} / {nav.total}
            </span>
          )}
          <button
            onClick={() => goToWord(nav.previous)}
            disabled={!nav.previous}
            aria-label="Previous word"
            style={navButtonStyle(!nav.previous)}
          >
            ← Previous
          </button>
          <button
            onClick={() => goToWord(nav.next)}
            disabled={!nav.next}
            aria-label="Next word"
            style={navButtonStyle(!nav.next)}
          >
            Next →
          </button>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 20, marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)' }}>{word.displayWord}</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 4 }}>
              {word.partOfSpeech}
              {word.ipa ? ` · ${word.ipa}` : word.phonetic ? ` · ${word.phonetic}` : ''}
              {` · ${word.difficultyLevel}`}
              {word.isDomainSpecific && ' · Domain-specific'}
            </p>
          </div>
          <span
            style={{
              fontSize: '0.65rem',
              fontWeight: 700,
              color: 'var(--primary-light)',
              border: '1px solid var(--border)',
              borderRadius: 999,
              padding: '2px 8px',
              whiteSpace: 'nowrap',
            }}
          >
            {word.difficultyLevel}
          </span>
        </div>

        {word.isIrregular && (word.pastSimpleForm || word.pastParticipleForm) && (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: 12 }}>
            Irregular: {word.displayWord} → {word.pastSimpleForm ?? '—'} → {word.pastParticipleForm ?? '—'}
          </p>
        )}

        {word.topics?.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
            {word.topics.map((topic) => (
              <span key={topic.id} style={{ fontSize: '0.72rem', color: 'var(--text-muted)', background: 'var(--bg)', borderRadius: 999, padding: '3px 10px' }}>
                {topic.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Translation</h3>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{word.georgianTranslation}</p>
      </div>

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
        <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Definition</h3>
        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>{word.englishDefinition}</p>
      </div>

      {word.examples?.length > 0 && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)', marginBottom: 10 }}>Examples</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {word.examples.map((ex, i) => (
              <div key={i}>
                <p style={{ fontSize: '0.86rem', color: 'var(--text)' }}>{ex.englishText}</p>
                {ex.georgianTranslation && <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{ex.georgianTranslation}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {word.memoryTip && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18, marginBottom: 16 }}>
          <h3 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text)', marginBottom: 8 }}>Memory tip</h3>
          <p style={{ fontSize: '0.85rem', color: 'var(--text)', background: 'var(--bg)', borderRadius: 'var(--radius-md)', padding: '10px 12px' }}>
            💡 {word.memoryTip}
          </p>
        </div>
      )}

      <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)', padding: 18 }}>
        {inDeck ? (
          <span style={{ fontSize: '0.82rem', color: 'var(--success)' }}>
            In deck · {word.userState.learningStatus} · Mastery {word.userState.masteryScore}%
          </span>
        ) : (
          <button onClick={handleAdd} className="btn-gradient" disabled={adding}>
            {adding ? 'Adding…' : '+ Add to deck'}
          </button>
        )}
      </div>
    </div>
  );
}
