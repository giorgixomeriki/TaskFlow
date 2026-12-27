import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import LoadingSpinner from '../components/LoadingSpinner';
import Icon, { IconButton } from '../components/vocab/Icon';
import { lessonKey, lessonOf, placeOf } from '../components/vocab/lesson';
import { isFresh, missedWords, running } from '../components/vocab/learnStores';
import { describeGrammar } from '../components/grammar/grammar';
import PlannerListening, { describeListening, minutesHeard, useListeningPlan } from '../components/listening/PlannerListening';
import PlannerGrammar, { WeeklyGrammarExam, useGrammarPlan } from '../components/grammar/PlannerGrammar';
import PlanDialog from '../components/vocab/PlanDialog';
import ReminderDialog from '../components/vocab/ReminderDialog';
import { activityOf, addDays, addMonths, dayName, isDate, longDay, monthName, monthOf, nearName, onDay, shortDay, shortMonth, weekName, weekOf, yearName, yearOf, yearSummary } from '../components/vocab/plan';
import { usePrefs } from '../components/vocab/usePrefs';
import useMenu from '../components/vocab/useMenu';
import { useStudio } from '../components/vocab/VocabularyStudio';
import { messageOf, plural, shortGeorgian } from '../components/vocab/words';
import DayDownloads, { DownloadsLink } from '../offline/DayDownloads';
import { choosePlanWords, getPlanDay, getPlanRange, savePlanSettings } from '../services/vocabularyStudioService';

const HOME = '/english/vocabulary';
const PLANNER = `${HOME}/planner`;
const VIEWS = { day: 'Day', week: 'Week', month: 'Month', year: 'Year' };
const NEW_PER_DAY = [5, 10, 15, 20, 25, 30];
const LOAD_ERROR = 'The plan could not be loaded. The server may still be waking up.';
const SHOWN_REVIEWS = 10;
const MAX_PRACTICE = 50;

/** Loads again whenever the plan or a word in it changes, and keeps showing the old answer meanwhile. */
function useFresh(key, load) {
  const { watchWords } = useStudio();
  const [state, setState] = useState({ key: null, data: null, failed: false });
  const wanted = useRef(null);
  const reload = useCallback(async () => {
    const ticket = {};
    wanted.current = ticket;
    try {
      const data = await load();
      if (wanted.current === ticket) setState({ key, data, failed: false });
    } catch { if (wanted.current === ticket) setState((old) => ({ ...old, failed: true })); }
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { reload(); return () => { wanted.current = null; }; }, [reload]);
  useEffect(() => watchWords(({ isPlan, settled }) => { if (isPlan || settled) reload(); }), [watchWords, reload]);
  const patch = useCallback((change) => setState((old) => ({ ...old, data: change(old.data) })), []);
  return { data: state.key === key ? state.data : null, failed: state.failed, reload, patch };
}

function Settings({ settings, onSaved }) {
  const [prefs, setPrefs] = usePrefs();
  const [reminds, setReminds] = useState(false);
  const { notify, prepare, refresh } = useStudio();
  const menu = useMenu();
  const latest = useRef(settings);
  const saving = useRef(Promise.resolve());
  const waiting = useRef(0);
  const [shown, setShown] = useState(settings);
  useEffect(() => { if (waiting.current === 0) { latest.current = settings; setShown(settings); } }, [settings]); // an older answer must not undo a change that is still on its way
  const save = (change) => {
    latest.current = { ...latest.current, ...change }; // two quick changes must not undo each other
    setShown(latest.current);
    const wanted = latest.current;
    waiting.current += 1;
    saving.current = saving.current.then(async () => { // one after another, so the day is prepared for the last one
      try { await savePlanSettings(wanted); await prepare(); } catch (err) { notify(messageOf(err, 'That wasn’t saved. Please try again.')); }
      waiting.current -= 1;
      if (waiting.current === 0) { refresh(); onSaved(); }
    });
  };
  return (
    <>
    <details className="vs-menu" ref={menu}>
      <summary className="vs-btn" aria-label="Planner settings"><Icon name="settings" /></summary>
      <div>
        <label>New words a day<select value={shown.newPerDay} onChange={(e) => save({ newPerDay: Number(e.target.value) })}>{NEW_PER_DAY.map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Choose words for me every day<input type="checkbox" checked={shown.chooseDaily} onChange={(e) => save({ chooseDaily: e.target.checked })} /></label>
        <label>Move unfinished words to the next day with room<input type="checkbox" checked={shown.moveUnfinished} onChange={(e) => save({ moveUnfinished: e.target.checked })} /></label>
        <label>Hide Georgian in lists until I point at it<input type="checkbox" checked={prefs.hideGeorgian} onChange={(e) => setPrefs({ hideGeorgian: e.target.checked })} /></label>
        <button type="button" className="vs-btn" onClick={() => { menu.current.removeAttribute('open'); setReminds(true); }}><Icon name="bell" />Daily reminder</button>
      </div>
    </details>
    {reminds && <ReminderDialog onClose={() => setReminds(false)} />}
    </>
  );
}

const Bar = ({ counts }) => <span className="vs-bar" aria-hidden="true"><i style={{ width: `${counts.planned ? (100 * counts.studied) / counts.planned : 0}%` }} /></span>;

function Row({ word, date, today, actions, selection, onPick }) {
  const { item, isStudied, isRecalled, isRetained, movedTo } = word;
  const tag = movedTo ? `Moved to ${onDay(movedTo, today)}` : isRetained ? 'Retained' : isRecalled ? 'Recalled' : isStudied ? 'Studied' : date < today ? 'Not studied' : '';
  const canChange = !movedTo && (date >= today || !isStudied);
  return (
    <li className="vs-plan-row">
      {selection
        ? <label className="vs-pick"><input type="checkbox" checked={selection.has(item.id)} disabled={!canChange} onChange={() => onPick(item.id)} aria-label={`Select ${item.displayWord}`} /></label>
        : <span className={`vs-done${isStudied ? ' is-on' : ''}`}>{isStudied && <Icon name="check" />}</span>}
      <Link to={`${HOME}/${item.id}`} className="vs-grow"><b lang="en">{item.displayWord}</b><span className="vs-ka" lang="ka">{shortGeorgian(item.georgian)}</span></Link>
      {tag && <span className="vs-muted">{tag}</span>}
      {canChange && !selection && <IconButton icon="calendar" label={`Move ${item.displayWord} to another day`} onClick={() => actions.move([word])} />}
      {canChange && !selection && date >= today && <IconButton icon="close" label={`Take ${item.displayWord} off this day`} onClick={() => actions.remove([word])} />}
    </li>
  );
}

const Section = ({ title, count, children, aside }) => (
  <section>
    <div className="vs-row vs-plan-head"><h2 className="vs-h2">{title}</h2><span className="vs-muted vs-grow">{count}</span>{aside}</div>
    {children}
  </section>
);

function Reviews({ day, onPractise }) {
  const { today, counts: { date }, reviews } = day;
  const [all, setAll] = useState(false);
  const isPast = date < today;
  const waiting = reviews.filter((r) => r.wasCorrect === null).length;
  if (!reviews.length) return null;
  return (
    <Section title={isPast ? 'Also reviewed' : 'Scheduled reviews'} count={isPast || date > today ? reviews.length : waiting ? `${waiting} due` : 'All done'}
      aside={<button type="button" className="vs-btn is-plain" onClick={() => onPractise(reviews.map((r) => r.item.id))}>Practise</button>}>
      {!isPast && <p className="vs-muted">These come from your review schedule by themselves.</p>}
      <ul className="vs-plan-list">
        {(all ? reviews : reviews.slice(0, SHOWN_REVIEWS)).map(({ item, wasCorrect }) => (
          <li key={item.id} className="vs-plan-row">
            <span className={`vs-done${wasCorrect !== null ? ' is-on' : ''}`}>{wasCorrect !== null && <Icon name="check" />}</span>
            <Link to={`${HOME}/${item.id}`} className="vs-grow"><b lang="en">{item.displayWord}</b><span className="vs-ka" lang="ka">{shortGeorgian(item.georgian)}</span></Link>
            {wasCorrect !== null && <span className="vs-muted">{wasCorrect ? 'Remembered' : 'Missed'}</span>}
          </li>
        ))}
      </ul>
      {!all && reviews.length > SHOWN_REVIEWS && <button type="button" className="vs-btn is-plain" onClick={() => setAll(true)}>Show all {reviews.length}</button>}
    </Section>
  );
}

const KINDS = { New: 'New words', Difficult: 'Difficult words', Review: 'Words to repeat' };

function Day({ date, day, patch }) {
  const navigate = useNavigate();
  const { changePlan, setPlanFor } = useStudio();
  const [selection, setSelection] = useState(null);
  const [moving, setMoving] = useState(null);
  const [busy, setBusy] = useState(false);
  const { today, counts, words, reviews, settings, unfinished } = day;
  const isPast = date < today;
  const isFuture = date > today;
  const newWords = words.filter((w) => w.kind === 'New').length;
  const lesson = lessonOf(day);
  const lessons = running.use();
  const kept = isFresh(lessons[lessonKey(date)]) ? lessons[lessonKey(date)] : null;
  const older = date === today ? Object.entries(lessons).find(([key, l]) => /^plan:[\d-]+$/.test(key) && l.date !== today && isFresh(l))?.[1] : null;
  const inDay = new Set(words.map((w) => w.item.id));
  const missed = missedWords.use().filter((id) => inDay.has(id)).length;

  const practise = (wordIds) => navigate(`${HOME}/practice?mode=Selected`, { state: { wordIds: wordIds.slice(0, MAX_PRACTICE) } });
  const learn = (only, of = date) => navigate(`${PLANNER}/${of}/learn${only ? `?only=${only}` : ''}`);
  const listen = () => navigate(`${HOME}/listen`, { state: { wordIds: words.map((w) => w.item.id).slice(0, MAX_PRACTICE), name: `Words for ${onDay(date, today)}`, back: `${PLANNER}${date === today ? '' : `/${date}`}` } });
  const actions = {
    move: (list) => setMoving(list),
    remove: (list) => {
      const gone = new Set(list.map((w) => w.item.id));
      patch((d) => ({ ...d, words: d.words.filter((w) => !gone.has(w.item.id)) }));
      setSelection(null);
      changePlan([...gone].map((id) => ({ id, from: date })), () => (list.length === 1 ? `${list[0].item.displayWord} is off this day` : `${plural(list.length, 'word')} taken off this day`));
    },
  };
  const choose = async () => { setBusy(true); await changePlan(() => choosePlanWords(date), (n) => `${plural(n, 'word')} chosen`, 'No more words to choose for this day'); setBusy(false); };
  const pickMyself = () => { setPlanFor(date); navigate(HOME); };
  const bring = (list) => changePlan(list.map(({ id, from }) => ({ id, from, to: today })), (n) => `${plural(n, 'word')} moved to today`);

  const changeable = words.filter((w) => !w.movedTo && (!isPast || !w.isStudied));
  const picked = selection ? changeable.filter((w) => selection.has(w.item.id)) : [];
  const pick = (id) => setSelection((old) => { const next = new Set(old); if (!next.delete(id)) next.add(id); return next; });
  const isEmpty = words.length === 0;
  const chooseButton = (isMain) => <button type="button" className={`vs-btn${isMain ? ' is-primary is-large' : ''}`} disabled={busy} onClick={choose}>Choose {isMain ? `${settings.newPerDay} words ` : ''}for me</button>;
  const addButton = (isMain) => <button type="button" className={`vs-btn${isMain ? ' is-large' : ''}`} onClick={pickMyself}><Icon name="plus" />{isMain ? 'Pick words myself' : 'Add words'}</button>;
  const isExamNext = date === today && !kept && !lesson.left && !lesson.due && !isEmpty && !counts.exam;
  const startLabel = kept ? `Continue: ${placeOf(kept)}`
    : lesson.left ? `${counts.studied ? 'Continue' : 'Start learning'}: ${[plural(lesson.left, 'word'), lesson.due && plural(lesson.due, 'review')].filter(Boolean).join(', ')}`
    : lesson.due ? `Review ${plural(lesson.due, 'word')}` : isExamNext ? 'Take the daily exam' : 'Study this day’s words again';

  return (
    <>
      <div className="vs-page">
        <div className="vs-stack vs-plan">
          {unfinished.length > 0 && (
            <div className="vs-card vs-row vs-plan-note"><p className="vs-grow">{plural(unfinished.length, 'word')} from earlier days {unfinished.length === 1 ? 'wasn’t' : 'weren’t'} studied.</p><button type="button" className="vs-btn" onClick={() => bring(unfinished)}>Move to today</button></div>
          )}
          {older && (
            <div className="vs-card vs-row vs-plan-note"><p className="vs-grow">Not finished {onDay(older.date, today)}: {placeOf(older)}.</p><button type="button" className="vs-btn" onClick={() => learn(undefined, older.date)}>Continue it</button></div>
          )}
          {!isEmpty && (
            <div className="vs-card vs-stack">
              <dl className="vs-figures">
                {[['Planned', counts.planned], ['Studied', counts.studied], ['Recalled', counts.recalled], ['Retained', counts.retained]].map(([name, n]) => <div key={name}><dd>{n}</dd><dt>{name}</dt></div>)}
              </dl>
              <div className="vs-bar" role="progressbar" aria-label="Words studied" aria-valuemin={0} aria-valuemax={counts.planned} aria-valuenow={counts.studied}><i style={{ width: `${(100 * counts.studied) / counts.planned}%` }} /></div>
            </div>
          )}
          {(!isEmpty || reviews.length > 0) && (
            <div className="vs-row">
              {isFuture
                ? changeable.length > 0 && <button type="button" className="vs-btn is-large" onClick={() => bring(changeable.map((w) => ({ id: w.item.id, from: date })))}>Study these today instead</button>
                : <button type="button" className="vs-btn is-primary is-large" onClick={() => learn(isExamNext ? 'exam' : undefined)}>{!kept && <Icon name="play" />}{startLabel}</button>}
            </div>
          )}
          {!isEmpty && (
            <div className="vs-ways" role="group" aria-label="One activity with this day’s words">
              <button type="button" className="vs-btn" onClick={() => learn('cards')}>Flashcards</button>
              <button type="button" className="vs-btn" onClick={() => learn('recall')}>Recall</button>
              <button type="button" className="vs-btn" disabled={!missed} onClick={() => learn('repeat')}>Missed{missed > 0 && ` (${missed})`}</button>
              <button type="button" className="vs-btn" onClick={() => learn('exam')}>Exam{counts.exam && ` ${counts.exam.correct}/${counts.exam.questions}`}</button>
              <button type="button" className="vs-btn" onClick={listen}>Listen</button>
              <button type="button" className="vs-btn" onClick={() => practise(words.map((w) => w.item.id))}>Games</button>
            </div>
          )}
          {(!isEmpty || reviews.length > 0) && <DayDownloads day={day} />}
          {isEmpty && (
            <div className="vs-card vs-stack">
              <p>{isPast ? 'No words were planned for this day.' : `No words planned for ${onDay(date, today)} yet.`}</p>
              {!isPast && <div className="vs-row">{chooseButton(true)}{addButton(true)}</div>}
              {!isPast && <p className="vs-muted">Your own unlearned words come first, with a few difficult ones.</p>}
            </div>
          )}
          <PlannerGrammar date={date} today={today} />
          <PlannerListening date={date} today={today} />
          {Object.entries(KINDS).map(([kind, title]) => {
            const list = words.filter((w) => w.kind === kind);
            return list.length > 0 && (
              <Section key={kind} title={title} count={kind === 'New' && !isPast ? `${list.length} of ${settings.newPerDay}` : list.length}
                aside={selection === null && <button type="button" className="vs-btn is-plain" onClick={() => practise(list.map((w) => w.item.id))}>Practise</button>}>
                <ul className="vs-plan-list">{list.map((w) => <Row key={w.item.id} word={w} date={date} today={today} actions={actions} selection={selection} onPick={pick} />)}</ul>
              </Section>
            );
          })}
          {!isEmpty && (
            <div className="vs-row">
              {!isPast && addButton(false)}
              {!isPast && newWords < settings.newPerDay && chooseButton(false)}
              {changeable.length > 1 && <button type="button" className={`vs-btn${selection ? ' is-on' : ' is-plain'}`} onClick={() => setSelection(selection ? null : new Set())}>{selection ? 'Stop selecting' : 'Select several'}</button>}
            </div>
          )}
          <Reviews day={day} onPractise={practise} />
          {!isEmpty && <p className="vs-muted">Recalled: typed from memory without a hint that day. Retained: typed from memory after three weeks or more. Finishing a day doesn’t mark its words as mastered.</p>}
        </div>
      </div>
      {selection && (
        <div className="vs-bulk">
          <div className="vs-row">
            <strong role="status">{plural(picked.length, 'word')} selected</strong>
            {picked.length < changeable.length && <button type="button" className="vs-btn is-plain" onClick={() => setSelection(new Set(changeable.map((w) => w.item.id)))}>Select all {changeable.length}</button>}
          </div>
          <div className="vs-row">
            <button type="button" className="vs-btn is-primary" disabled={!picked.length} onClick={() => actions.move(picked)}>Move</button>
            {!isPast && <button type="button" className="vs-btn" disabled={!picked.length} onClick={() => actions.remove(picked)}>Take off</button>}
            <button type="button" className="vs-btn" disabled={!picked.length} onClick={() => practise(picked.map((w) => w.item.id))}>Practise</button>
          </div>
        </div>
      )}
      {moving && <PlanDialog words={moving.map((w) => ({ id: w.item.id, from: date }))} title={`Move ${moving.length === 1 ? `“${moving[0].item.displayWord}”` : plural(moving.length, 'word')}`} onDone={() => setSelection(null)} onClose={() => setMoving(null)} />}
    </>
  );
}

const describe = (d, grammar) => [d.planned > 0 && `${plural(d.planned, 'word')} planned, ${d.studied} studied`, d.reviews > 0 && plural(d.reviews, 'review'), d.exam && `exam ${d.exam.correct} of ${d.exam.questions}`, describeGrammar(grammar?.get(d.date)), describeListening(d.listening)].filter(Boolean).join(', ') || 'Nothing planned';

function Week({ range, grammar, onOpen }) {
  const navigate = useNavigate();
  const { changePlan } = useStudio();
  const [busy, setBusy] = useState(false);
  const { today, days } = range;
  const { weekExam } = days[0];
  const open = days.filter((d) => d.date >= today);
  /** One request after another: each day leaves out what the ones before it took. */
  const fillAll = async () => {
    const undo = [];
    for (const d of open) undo.push(...(await choosePlanWords(d.date)).undo); // eslint-disable-line no-await-in-loop
    return { changed: undo.length, undo };
  };
  const fill = async () => { setBusy(true); await changePlan(fillAll, (n) => `${plural(n, 'word')} chosen for ${plural(open.length, 'day')}`, 'These days are already full'); setBusy(false); };
  return (
    <>
    <div className="vs-row vs-week-bar">
      <button type="button" className="vs-btn is-primary" disabled={!days.some((d) => d.studied)} onClick={() => navigate(`${PLANNER}/${days[0].date < today && days[6].date >= today ? today : days[0].date}/learn?only=week`)}>Weekly exam</button>
      {open.length > 1 && <button type="button" className="vs-btn" disabled={busy} onClick={fill}>{busy ? 'Choosing…' : `Fill ${open.length === 7 ? 'the week' : `these ${open.length} days`} for me`}</button>}
      <WeeklyGrammarExam grammar={grammar} />
      <span className="vs-muted">{weekExam ? `Last result: ${weekExam.correct} of ${weekExam.questions} right.` : days.some((d) => d.studied) ? 'What you studied this week, and some from the weeks before.' : 'The exam opens once you have studied words this week.'}</span>
    </div>
    <div className="vs-week">
      {days.map((d) => (
        <button key={d.date} type="button" className={`vs-card${d.date === today ? ' is-today' : ''}`} onClick={() => onOpen(d.date)}>
          <span><strong>{shortDay(d.date)}</strong>{nearName(d.date, today) && <small>{nearName(d.date, today)}</small>}</span>
          <span className="vs-grow">
            <span className="vs-ellipsis" lang="en">{d.firstWords.join(', ')}{d.planned > d.firstWords.length && ` and ${d.planned - d.firstWords.length} more`}</span>
            {d.planned > 0 && <Bar counts={d} />}
            <span className="vs-muted">{describe(d, grammar)}</span>
          </span>
        </button>
      ))}
    </div>
    </>
  );
}

const HeatKey = () => <div className="vs-row vs-muted vs-heat-key"><span>Words, reviews and minutes of listening: none</span>{[0, 1, 2, 3, 4].map((n) => <i key={n} className={`is-heat-${n}`} />)}<span>20 or more</span></div>;

function Month({ range, grammar, date, onOpen }) {
  const days = new Map(range.days.map((d) => [d.date, d]));
  return (
    <>
      <div className="vs-month">
        {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="vs-muted">{d}</span>)}
        {monthOf(date).flat().map((d) => {
          const counts = days.get(d);
          const gram = grammar.get(d);
          const isIn = d.slice(0, 7) === date.slice(0, 7);
          return (
            <button key={d} type="button" className={`is-heat-${activityOf(counts, range.today)}${d === range.today ? ' is-today' : ''}${isIn ? '' : ' is-other'}`} aria-label={`${longDay(d)}: ${describe(counts, grammar)}`} onClick={() => onOpen(d)}>
              <span>{Number(d.slice(8))}{counts.exam && <small>{counts.exam.correct}/{counts.exam.questions}</small>}</span>
              {(gram?.planned.length > 0 || gram?.practised.length > 0) && <em className="vs-gram" title={describeGrammar(gram)}>{[...gram.planned, ...gram.practised].every((t) => t.answers) ? 'Gr ✓' : 'Gr'}</em>}
              {counts.planned > 0 && <strong>{counts.planned}</strong>}
              {counts.planned > 0 && <Bar counts={counts} />}
            </button>
          );
        })}
      </div>
      <HeatKey />
      <p className="vs-muted">The large number is how many words are planned, the bar how many of them are studied, and a small 9/12 is the exam. Gr marks a day with grammar. The colour also counts minutes of listening. Open a day to see what is in it.</p>
    </>
  );
}

const ARROWS = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

/** One column a week, as in GitHub's calendar. The squares are too small to open a day by accident, so a tap first says what is in it. */
function Year({ range, grammar, date, onOpen }) {
  const { today } = range;
  const scroller = useRef(null);
  const [chosen, setChosen] = useState(date);
  const days = new Map(range.days.map((d) => [d.date, d]));
  const weeks = yearOf(date);
  const { studied, reviews, minutes, active, longest, current } = yearSummary(range.days, today);
  useEffect(() => { scroller.current.scrollLeft = scroller.current.scrollWidth; }, []); // the newest weeks first
  const onKeyDown = (e) => {
    const next = ARROWS[e.key] && addDays(chosen, ARROWS[e.key]);
    if (!days.has(next)) return;
    e.preventDefault();
    setChosen(next);
    scroller.current.querySelector(`[data-date="${next}"]`).focus();
  };
  return (
    <>
      <p>{active ? <><strong>{plural(studied, 'word')} studied</strong>{reviews > 0 && `, ${plural(reviews, 'review')} answered`}{minutes > 0 && `, ${plural(minutes, 'minute')} of listening`} on {plural(active, 'day')}. Longest run: {plural(longest, 'day')}{current > 1 && `, now ${current}`}.</> : 'Nothing studied in this year yet.'}</p>
      <div className="vs-year" ref={scroller}>
        <div className="vs-year-months" aria-hidden="true">{weeks.map((w, i) => { const first = w.find((d) => d.endsWith('-01')); return first && i < 51 ? <span key={w[0]} style={{ gridColumn: `${i + 2} / span 3` }}>{shortMonth(first)}</span> : null; })}</div>
        <div className="vs-year-days" role="group" aria-label="What was done on each day. The arrow keys move between days." onKeyDown={onKeyDown}>
          {['Mon', '', 'Wed', '', 'Fri', '', 'Sun'].map((d, i) => <span key={i} aria-hidden="true">{d}</span>)}
          {weeks.flat().map((d) => <button key={d} type="button" data-date={d} tabIndex={d === chosen ? 0 : -1} aria-pressed={d === chosen} title={`${shortDay(d)}: ${describe(days.get(d), grammar)}`} aria-label={`${longDay(d, true)}: ${describe(days.get(d), grammar)}`} className={`is-heat-${activityOf(days.get(d), today)}${d === today ? ' is-today' : ''}${d > today ? ' is-other' : ''}`} onClick={() => setChosen(d)} />)}
        </div>
      </div>
      <HeatKey />
      <div className="vs-card vs-row" aria-live="polite">
        <div className="vs-grow"><strong>{longDay(chosen, true)}</strong><p className="vs-muted">{describe(days.get(chosen), grammar)}</p></div>
        <button type="button" className="vs-btn" onClick={() => onOpen(chosen)}>Open this day</button>
      </div>
    </>
  );
}

const SHOWN = { week: [Week, weekOf], month: [Month, (date) => monthOf(date).flat()], year: [Year, (date) => yearOf(date).flat()] };

function Overview({ view, date, onOpen }) {
  const [View, daysOf] = SHOWN[view];
  const days = daysOf(date);
  const { days: grammar } = useGrammarPlan(days[0], days.at(-1));
  const { days: listening } = useListeningPlan(days[0], days.at(-1));
  const { data, failed, reload } = useFresh(`${days[0]} ${days.at(-1)}`, () => getPlanRange(days[0], days.at(-1)));
  return (
    <div className="vs-page">
      <div className="vs-stack">
        {data ? <View key={days[0]} range={{ ...data, days: data.days.map((d) => ({ ...d, listening: listening.get(d.date), minutes: minutesHeard(listening.get(d.date)) })) }} grammar={grammar} date={date} onOpen={onOpen} /> : failed ? <LoadError message={LOAD_ERROR} onRetry={reload} /> : <LoadingSpinner />}
      </div>
    </div>
  );
}

function DayView({ date, onSettings }) {
  const { data, failed, reload, patch } = useFresh(date, () => getPlanDay(date));
  useEffect(() => { if (data) onSettings(data.settings, reload); }, [data, reload, onSettings]);
  if (!data) return <div className="vs-page">{failed ? <LoadError message={LOAD_ERROR} onRetry={reload} /> : <LoadingSpinner />}</div>;
  return <Day date={date} day={data} patch={patch} />;
}

/** Which words to study on which day. The lists are plans only: status, collections and reviews live elsewhere. */
export default function VocabularyPlannerPage() {
  const navigate = useNavigate();
  const { date: asked } = useParams();
  const [params] = useSearchParams();
  const { overview, isOffline, refresh } = useStudio();
  const [settings, setSettings] = useState(null);
  const onSettings = useCallback((value, reload) => setSettings({ value, reload }), []);
  const view = VIEWS[params.get('view')] ? params.get('view') : 'day';
  const today = overview?.plan.date;
  const wanted = isDate(asked) ? asked : today;
  const date = view === 'year' && wanted > today ? today : wanted; // a year looks back

  const open = (to, nextView = view) => navigate(`${PLANNER}${to === today ? '' : `/${to}`}${nextView === 'day' ? '' : `?view=${nextView}`}`);
  if (!today) return <div className="vs-page">{isOffline ? <LoadError message={LOAD_ERROR} onRetry={refresh} /> : <LoadingSpinner />}</div>;

  const step = (by) => (view === 'day' ? addDays(date, by) : view === 'week' ? addDays(date, 7 * by) : view === 'month' ? addMonths(date, by) : addDays(date, 364 * by));
  const title = view === 'day' ? longDay(date) : view === 'week' ? weekName(weekOf(date)) : view === 'month' ? monthName(date) : yearName(yearOf(date));
  return (
    <>
      <div className="vs-plan-bar">
        <div className="vs-row">
          <h1 className="vs-title vs-grow">{title}</h1>
          <div className="vs-segments" role="group" aria-label="View">{Object.entries(VIEWS).map(([v, name]) => <button key={v} type="button" className={view === v ? 'is-on' : ''} aria-pressed={view === v} onClick={() => open(date, v)}>{name}</button>)}</div>
          <DownloadsLink />
          {settings && <Settings settings={settings.value} onSaved={() => { settings.reload(); refresh(); }} />}
        </div>
        <nav className="vs-row" aria-label="Choose a day">
          <IconButton icon="previous" label={`Previous ${view}`} onClick={() => open(step(-1))} />
          {view === 'day'
            ? [-1, 0, 1].map((n) => addDays(today, n)).map((d) => <button key={d} type="button" className={`vs-chip${d === date ? ' is-on' : ''}`} aria-pressed={d === date} onClick={() => open(d)}>{dayName(d, today)}</button>)
            : <button type="button" className="vs-chip" onClick={() => open(today)}>Today</button>}
          <IconButton icon="next" label={`Next ${view}`} onClick={() => open(step(1))} />
        </nav>
      </div>
      {view === 'day' ? <DayView key={date} date={date} onSettings={onSettings} /> : <Overview view={view} date={date} onOpen={(d) => open(d, 'day')} />}
    </>
  );
}
