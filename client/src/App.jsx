import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Login           from './pages/Login';
import Register        from './pages/Register';
import Dashboard       from './pages/Dashboard';
import TaskWorkspace   from './pages/TaskWorkspace';
import SkillsPage      from './pages/SkillsPage';
import GymPage         from './pages/GymPage';
import HabitPage       from './pages/HabitPage';
import FinanceDashboard from './pages/FinanceDashboard';
import FocusModeLayout  from './components/FocusModeLayout';
import FocusArenaLayout from './components/FocusArenaLayout';
import Layout           from './components/Layout';
import ProtectedRoute   from './router/ProtectedRoute';
import GuestRoute       from './router/GuestRoute';
import LoadingSpinner   from './components/LoadingSpinner';
import { useAuth }      from './context/AuthContext';
import CognitiveProvider       from './providers/CognitiveProvider';
import CognitiveDashboard      from './pages/CognitiveDashboard';
import ModulesPage             from './pages/ModulesPage';
import TodayRoutinePage        from './pages/TodayRoutinePage';
import QaTrainerPage           from './pages/QaTrainerPage';
import StartupDecisionsPage    from './pages/StartupDecisionsPage';
import MemoryTrainingPage      from './pages/MemoryTrainingPage';
import WeeklyReviewPage        from './pages/WeeklyReviewPage';
import MonthlyProgressPage     from './pages/MonthlyProgressPage';
import LearningPage            from './pages/LearningPage';
import PracticeSessionPage     from './pages/PracticeSessionPage';
import LearningProgressPage    from './pages/LearningProgressPage';
import VocabularyStudio        from './components/vocab/VocabularyStudio';
import VocabularyWordsPage     from './pages/VocabularyWordsPage';
import VocabularyPlannerPage   from './pages/VocabularyPlannerPage';
import VocabularyLessonPage    from './pages/VocabularyLessonPage';
import VocabularySortPage      from './pages/VocabularySortPage';
import VocabularyPracticePage  from './pages/VocabularyPracticePage';
import VocabularySessionPage from './pages/VocabularySessionPage';
import VocabularyListenPage from './pages/VocabularyListenPage';
import VocabularyExplorePage from './pages/VocabularyExplorePage';
import WordFamiliesPage from './pages/WordFamiliesPage';
import WordComparisonsPage from './pages/WordComparisonsPage';
import WordStoriesPage from './pages/WordStoriesPage';
import VocabularyCollectionsPage from './pages/VocabularyCollectionsPage';
import VocabularyProgressPage  from './pages/VocabularyProgressPage';
import VocabularyMatchingPage  from './pages/VocabularyMatchingPage';
import EnglishReviewPage       from './pages/EnglishReviewPage';
import EnglishProgressPage     from './pages/EnglishProgressPage';
import EnglishTodayPage        from './pages/EnglishTodayPage';
import DailySessionPage        from './pages/DailySessionPage';
import GrammarStudio from './components/grammar/GrammarStudio';
import GrammarOverviewPage from './pages/GrammarOverviewPage';
import GrammarTopicsPage from './pages/GrammarTopicsPage';
import GrammarComparePage from './pages/GrammarComparePage';
import GrammarPracticePage from './pages/GrammarPracticePage';
import GrammarSheetsPage from './pages/GrammarSheetsPage';
import GrammarProgressPage from './pages/GrammarProgressPage';
import EarlierLessonPage, { OldGrammarAddress } from './pages/GrammarPage';
import OfflineGrammarPage, { OfflineSheetPage } from './pages/OfflineGrammarPage';
import ReadingPage             from './pages/ReadingPage';
import ListeningStudio, { OldListeningAddress } from './components/listening/ListeningStudio';
import ListeningTodayPage      from './pages/ListeningTodayPage';
import ListeningExplorePage    from './pages/ListeningExplorePage';
import ListeningLevelsPage     from './pages/ListeningLevelsPage';
import ListeningTopicsPage     from './pages/ListeningTopicsPage';
import ListeningPracticePage   from './pages/ListeningPracticePage';
import ListeningLibraryPage    from './pages/ListeningLibraryPage';
import ListeningProgressPage   from './pages/ListeningProgressPage';
import OfflineListeningPage    from './pages/OfflineListeningPage';
import WritingPage             from './pages/WritingPage';
import SpeakingPage            from './pages/SpeakingPage';
import WeakAreasPage           from './pages/WeakAreasPage';
import AICoachPage             from './pages/AICoachPage';
import EnglishLayout           from './components/EnglishLayout';
import LearnSessionPage        from './pages/LearnSessionPage';
import MistakesPage            from './pages/MistakesPage';
import StoriesPage             from './pages/StoriesPage';
import OfflinePage             from './pages/OfflinePage';
import OfflineHint             from './offline/OfflineHint';
import { getAccount }          from './offline/offline';

export default function App() {
  const { isLoading, isAuthenticated, isUnreachable } = useAuth();
  const { pathname } = useLocation();

  // Needs neither the server nor a login, so it doesn't wait for them.
  if (/^\/offline(\/|$)/.test(pathname)) {
    return (
      <Routes>
        <Route path="/offline/:date?" element={<OfflinePage />} />
        <Route path="/offline/grammar/:slug" element={<OfflineGrammarPage />} />
        <Route path="/offline/grammar/:slug/practice" element={<OfflineGrammarPage isPlaying />} />
        <Route path="/offline/listening/:slug" element={<OfflineListeningPage />} />
        <Route path="/offline/sheets/:key" element={<OfflineSheetPage />} />
      </Routes>
    );
  }
  if (isLoading) {
    return <><LoadingSpinner fullScreen /><OfflineHint /></>;
  }
  if (!isAuthenticated && isUnreachable && getAccount()) {
    return <Navigate to="/offline" replace />;
  }

  return (
    <Routes>
      {/* ── Public (guest-only) ── */}
      <Route path="/login"    element={<GuestRoute><Login /></GuestRoute>} />
      <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />

      {/* ── Fullscreen modes — own headers, no shared Layout ── */}
      <Route path="/task/:id"  element={<ProtectedRoute><TaskWorkspace /></ProtectedRoute>} />
      <Route path="/focus/:id" element={<ProtectedRoute><FocusModeLayout /></ProtectedRoute>} />
      <Route path="/arena/:id" element={<ProtectedRoute><FocusArenaLayout /></ProtectedRoute>} />

      {/* ── Protected pages — all share the Navbar + Sidebar Layout ── */}
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/finance"   element={<FinanceDashboard />} />
        <Route path="/habits"    element={<HabitPage />} />
        <Route path="/gym"       element={<GymPage />} />
        <Route path="/skills"    element={<SkillsPage />} />

        {/* ── Platform: Learning Center / English Coach / AI ── */}
        <Route path="/learning"                    element={<LearningPage />} />
        <Route path="/learning/practice/:topicSlug" element={<PracticeSessionPage />} />
        <Route path="/learning/progress"            element={<LearningProgressPage />} />
        <Route element={<EnglishLayout />}>
          <Route path="/english"            element={<EnglishTodayPage />} />
          <Route path="/english/session"    element={<DailySessionPage />} />
          <Route path="/english/vocabulary/matching" element={<VocabularyMatchingPage />} />
          <Route path="/english/vocabulary" element={<VocabularyStudio />}>
            {/* One route for the list and an open word, so the list stays as it is behind it. */}
            <Route path=":id?" element={<VocabularyWordsPage />} />
            <Route path="planner/:date?" element={<VocabularyPlannerPage />} />
            <Route path="planner/:date/learn" element={<VocabularyLessonPage />} />
            <Route path="sort" element={<VocabularySortPage />} />
            <Route path="practice" element={<VocabularyPracticePage />} />
            <Route path="today" element={<VocabularySessionPage key="day" kind="day" />} />
            <Route path="marathon" element={<VocabularySessionPage key="marathon" kind="marathon" />} />
            <Route path="listen" element={<VocabularyListenPage />} />
            <Route path="explore" element={<VocabularyExplorePage />} />
            <Route path="explore/families/:key?" element={<WordFamiliesPage />} />
            <Route path="explore/compare/:key?" element={<WordComparisonsPage />} />
            <Route path="explore/stories/:key?" element={<WordStoriesPage />} />
            <Route path="collections" element={<VocabularyCollectionsPage />} />
            <Route path="progress" element={<VocabularyProgressPage />} />
          </Route>
          <Route path="/english/review"     element={<EnglishReviewPage />} />
          <Route path="/english/grammar/lessons/:slug" element={<EarlierLessonPage />} />
          <Route path="/english/grammar" element={<GrammarStudio />}>
            <Route index element={<GrammarOverviewPage />} />
            {/* One route for the list and an open topic, so the list stays as it is behind it. */}
            <Route path="topics/:slug?" element={<GrammarTopicsPage />} />
            <Route path="compare/:slug?" element={<GrammarComparePage />} />
            <Route path="practice" element={<GrammarPracticePage />} />
            <Route path="sheets/:key?" element={<GrammarSheetsPage />} />
            <Route path="progress" element={<GrammarProgressPage />} />
            <Route path=":slug" element={<OldGrammarAddress />} />
          </Route>
          <Route path="/english/reading"        element={<ReadingPage />} />
          <Route path="/english/reading/:slug"  element={<ReadingPage />} />
          <Route path="/english/listening" element={<ListeningStudio />}>
            <Route index element={<ListeningTodayPage />} />
            <Route path="explore" element={<ListeningExplorePage />} />
            <Route path="levels" element={<ListeningLevelsPage />} />
            <Route path="topics" element={<ListeningTopicsPage />} />
            <Route path="practice" element={<ListeningPracticePage />} />
            <Route path="library" element={<ListeningLibraryPage />} />
            <Route path="progress" element={<ListeningProgressPage />} />
            <Route path=":slug" element={<OldListeningAddress />} />
          </Route>
          <Route path="/english/writing"        element={<WritingPage />} />
          <Route path="/english/writing/:slug"  element={<WritingPage />} />
          <Route path="/english/speaking"       element={<SpeakingPage />} />
          <Route path="/english/speaking/:slug" element={<SpeakingPage />} />
          <Route path="/english/weak-areas" element={<WeakAreasPage />} />
          <Route path="/english/progress"   element={<EnglishProgressPage />} />
          <Route path="/english/learn/:id"  element={<LearnSessionPage />} />
          <Route path="/english/mistakes"   element={<MistakesPage />} />
          <Route path="/english/stories"    element={<StoriesPage />} />
        </Route>
        <Route path="/ai-coach"           element={<AICoachPage />} />

        {/* ── Cognitive Performance OS — isolated provider ── */}
        <Route element={<CognitiveProvider />}>
          <Route path="/dashboard/cognitive"      element={<CognitiveDashboard />} />
          <Route path="/modules"                  element={<ModulesPage />} />
          <Route path="/routine/today"            element={<TodayRoutinePage />} />
          <Route path="/training/qa"              element={<QaTrainerPage />} />
          <Route path="/training/startup-decisions" element={<StartupDecisionsPage />} />
          <Route path="/training/memory"          element={<MemoryTrainingPage />} />
          <Route path="/review/weekly"            element={<WeeklyReviewPage />} />
          <Route path="/progress/monthly"         element={<MonthlyProgressPage />} />
        </Route>

        {/* Default redirects */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Route>
    </Routes>
  );
}
