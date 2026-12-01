import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Outlet } from 'react-router-dom';
import { getCognitiveDashboard } from '../services/cognitiveService';

const CognitiveContext = createContext(null);

export function useCognitive() {
  const ctx = useContext(CognitiveContext);
  if (!ctx) throw new Error('useCognitive must be used within CognitiveProvider');
  return ctx;
}

export default function CognitiveProvider() {
  const [profile, setProfile]           = useState({ mode: 'qa' });
  const [todayMetrics, setTodayMetrics] = useState(null);
  const [deepWorkCount, setDeepWorkCount] = useState(0);
  const [loading, setLoading]           = useState(true);
  const [memoryHistory, setMemoryHistory] = useState([]);

  const refreshDashboard = useCallback(async () => {
    try {
      const data = await getCognitiveDashboard();
      setProfile(data.profile || { mode: 'qa' });
      setTodayMetrics(data.metrics);
      setDeepWorkCount(data.deepWorkSessionsToday || 0);
    } catch {
      // fail silently — individual pages show their own errors
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refreshDashboard(); }, [refreshDashboard]);

  const setMode = useCallback((mode) => {
    setProfile((prev) => ({ ...prev, mode }));
  }, []);

  const addMemoryResult = useCallback((result) => {
    setMemoryHistory((h) => [result, ...h].slice(0, 10));
  }, []);

  return (
    <CognitiveContext.Provider
      value={{ profile, todayMetrics, deepWorkCount, loading, refreshDashboard, setMode, memoryHistory, addMemoryResult }}
    >
      <Outlet />
    </CognitiveContext.Provider>
  );
}
