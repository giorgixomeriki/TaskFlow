import { useNavigate, useLocation } from 'react-router-dom';
import { useEnglishAuth } from '../context/EnglishAuthContext';

const PLATFORM_ITEMS = [
  {
    path: '/learning',
    label: 'Learning',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
  {
    path: '/english',
    label: 'English',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
      </svg>
    ),
  },
  {
    path: '/ai-coach',
    label: 'AI Coach',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a4 4 0 0 1 4 4v2a4 4 0 0 1-8 0V6a4 4 0 0 1 4-4Z" /><path d="M6 12v1a6 6 0 0 0 12 0v-1" /><line x1="12" y1="19" x2="12" y2="22" />
      </svg>
    ),
  },
];

const COGNITIVE_ITEMS = [
  {
    path: '/dashboard/cognitive',
    label: 'Cognitive',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96-.46 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24A2.5 2.5 0 0 1 9.5 2Z" />
        <path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96-.46 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24A2.5 2.5 0 0 0 14.5 2Z" />
      </svg>
    ),
  },
  {
    path: '/modules',
    label: 'Modules',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    path: '/routine/today',
    label: 'Today',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    path: '/training/qa',
    label: 'QA Trainer',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    ),
  },
  {
    path: '/training/startup-decisions',
    label: 'Decisions',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
    ),
  },
  {
    path: '/training/memory',
    label: 'Memory',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2" /><line x1="12" y1="12" x2="12" y2="16" /><line x1="10" y1="14" x2="14" y2="14" />
      </svg>
    ),
  },
  {
    path: '/review/weekly',
    label: 'Weekly',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" /><line x1="12" y1="20" x2="12" y2="4" /><line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    path: '/progress/monthly',
    label: 'Progress',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
];

const NAV_ITEMS = [
  {
    path:  '/dashboard',
    label: 'Dashboard',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" />
      </svg>
    ),
  },
  {
    path:  '/finance',
    label: 'Finance',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="12" y1="1" x2="12" y2="23" />
        <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    path:  '/habits',
    label: 'Habits',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    ),
  },
  {
    path:  '/gym',
    label: 'Gym',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 6.5h11" /><path d="M6.5 17.5h11" />
        <path d="M3 9.5h2v5H3z" /><path d="M19 9.5h2v5h-2z" />
        <path d="M1 11.5h2" /><path d="M21 11.5h2" />
      </svg>
    ),
  },
  {
    path:  '/skills',
    label: 'Skills',
    icon: (
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
      </svg>
    ),
  },
];

export default function Sidebar({ open }) {
  const navigate  = useNavigate();
  const location  = useLocation();
  const { status: englishStatus } = useEnglishAuth();

  return (
    <nav
      style={{
        width:          220,
        height:         '100%',
        background:     'var(--surface)',
        borderRight:    '1px solid var(--border)',
        display:        'flex',
        flexDirection:  'column',
        padding:        '16px 10px',
        gap:            4,
        overflowY:      'auto',
        overflowX:      'hidden',
      }}
    >
      {/* Section label */}
      <p
        style={{
          fontSize:      '0.55rem',
          fontWeight:    700,
          color:         'var(--text-muted)',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          padding:       '4px 10px 8px',
          opacity:       0.6,
        }}
      >
        Navigation
      </p>

      {/* Nav items */}
      {NAV_ITEMS.map(({ path, label, icon }) => {
        const active = location.pathname === path;
        return (
          <button
            key={path}
            onClick={() => navigate(path)}
            style={{
              display:      'flex',
              alignItems:   'center',
              gap:          10,
              padding:      '9px 12px',
              borderRadius: 'var(--radius-md)',
              border:       'none',
              background:   active ? 'rgba(124,58,237,0.14)' : 'transparent',
              color:        active ? '#a78bfa' : 'var(--text-muted)',
              fontSize:     '0.85rem',
              fontWeight:   active ? 600 : 400,
              cursor:       'pointer',
              textAlign:    'left',
              width:        '100%',
              transition:   'all var(--transition-sm)',
              boxShadow:    active ? 'inset 2px 0 0 #7c3aed' : 'none',
            }}
            onMouseEnter={(e) => {
              if (!active) {
                e.currentTarget.style.background = 'var(--surface-hover)';
                e.currentTarget.style.color = 'var(--text)';
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--text-muted)';
              }
            }}
          >
            {icon}
            {label}
          </button>
        );
      })}

      {/* Platform section — Learning Center / English Coach / AI */}
      <p
        style={{
          fontSize:      '0.55rem',
          fontWeight:    700,
          color:         'var(--text-muted)',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          padding:       '14px 10px 6px',
          opacity:       0.6,
        }}
      >
        Platform
      </p>

      {PLATFORM_ITEMS.map(({ path, label, icon }) => {
        const active = location.pathname === path || location.pathname.startsWith(path + '/');
        return (
          <button
            key={path}
            onClick={() => navigate(path)}
            style={{
              display:      'flex',
              alignItems:   'center',
              gap:          10,
              padding:      '9px 12px',
              borderRadius: 'var(--radius-md)',
              border:       'none',
              background:   active ? 'rgba(16,185,129,0.14)' : 'transparent',
              color:        active ? '#34d399' : 'var(--text-muted)',
              fontSize:     '0.85rem',
              fontWeight:   active ? 600 : 400,
              cursor:       'pointer',
              textAlign:    'left',
              width:        '100%',
              transition:   'all var(--transition-sm)',
              boxShadow:    active ? 'inset 2px 0 0 #10b981' : 'none',
            }}
            onMouseEnter={(e) => {
              if (!active) {
                e.currentTarget.style.background = 'var(--surface-hover)';
                e.currentTarget.style.color = 'var(--text)';
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--text-muted)';
              }
            }}
          >
            {icon}
            <span style={{ flex: 1 }}>{label}</span>
            {label === 'English' && englishStatus === 'unavailable' && (
              <span
                title="English Coach service is unavailable"
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: 'var(--danger)',
                  flexShrink: 0,
                }}
              />
            )}
          </button>
        );
      })}

      {/* Cognitive OS section */}
      <p
        style={{
          fontSize:      '0.55rem',
          fontWeight:    700,
          color:         'var(--text-muted)',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          padding:       '14px 10px 6px',
          opacity:       0.6,
        }}
      >
        Cognitive OS
      </p>

      {COGNITIVE_ITEMS.map(({ path, label, icon }) => {
        const active = location.pathname === path || location.pathname.startsWith(path + '/');
        return (
          <button
            key={path}
            onClick={() => navigate(path)}
            style={{
              display:      'flex',
              alignItems:   'center',
              gap:          10,
              padding:      '9px 12px',
              borderRadius: 'var(--radius-md)',
              border:       'none',
              background:   active ? 'rgba(99,102,241,0.14)' : 'transparent',
              color:        active ? '#a78bfa' : 'var(--text-muted)',
              fontSize:     '0.85rem',
              fontWeight:   active ? 600 : 400,
              cursor:       'pointer',
              textAlign:    'left',
              width:        '100%',
              transition:   'all var(--transition-sm)',
              boxShadow:    active ? 'inset 2px 0 0 #6366f1' : 'none',
            }}
            onMouseEnter={(e) => {
              if (!active) {
                e.currentTarget.style.background = 'var(--surface-hover)';
                e.currentTarget.style.color = 'var(--text)';
              }
            }}
            onMouseLeave={(e) => {
              if (!active) {
                e.currentTarget.style.background = 'transparent';
                e.currentTarget.style.color = 'var(--text-muted)';
              }
            }}
          >
            {icon}
            {label}
          </button>
        );
      })}

      {/* Bottom spacer */}
      <div style={{ flex: 1 }} />

      {/* App version / footer */}
      <p
        style={{
          fontSize:   '0.6rem',
          color:      'var(--text-muted)',
          opacity:    0.35,
          textAlign:  'center',
          padding:    '8px 0',
          letterSpacing: '0.06em',
        }}
      >
        TaskFlow
      </p>
    </nav>
  );
}
