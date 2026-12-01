import { useNavigate } from 'react-router-dom';

const MODULES = [
  {
    type: 'fluid',
    label: 'Fluid Intelligence',
    description: 'Working memory, pattern recognition, and novel problem solving.',
    color: '#6366f1',
    links: [
      { label: 'Memory Training', href: '/training/memory' },
      { label: 'Today\'s Routine', href: '/routine/today' },
    ],
  },
  {
    type: 'crystallized',
    label: 'Crystallized Intelligence',
    description: 'Domain knowledge, reasoning from experience, and language skills.',
    color: '#10b981',
    links: [
      { label: 'QA Trainer', href: '/training/qa' },
      { label: 'Weekly Review', href: '/review/weekly' },
    ],
  },
  {
    type: 'executive',
    label: 'Executive Function',
    description: 'Decision-making, planning, focus control, and cognitive flexibility.',
    color: '#f59e0b',
    links: [
      { label: 'Startup Decisions', href: '/training/startup-decisions' },
      { label: 'Monthly Progress', href: '/progress/monthly' },
    ],
  },
];

export default function ModulesPage() {
  const navigate = useNavigate();

  return (
    <div style={{ padding: '32px 40px', maxWidth: 860, margin: '0 auto' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginBottom: 8 }}>Cognitive Modules</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: 32 }}>
        Three pillars of cognitive training — fluid, crystallized, and executive function.
      </p>

      <div style={{ display: 'grid', gap: 20 }}>
        {MODULES.map(({ type, label, description, color, links }) => (
          <div
            key={type}
            style={{
              background: 'var(--surface)', border: `1px solid var(--border)`,
              borderLeft: `4px solid ${color}`,
              borderRadius: 12, padding: '24px 28px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
              <div style={{ flex: 1 }}>
                <span style={{
                  display: 'inline-block', background: `${color}22`, color,
                  fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase',
                  letterSpacing: '0.1em', borderRadius: 4, padding: '2px 8px', marginBottom: 8,
                }}>{type}</span>
                <h2 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--text)', margin: '0 0 8px' }}>{label}</h2>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: 0 }}>{description}</p>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
                {links.map(({ label: lbl, href }) => (
                  <button
                    key={href}
                    onClick={() => navigate(href)}
                    style={{
                      background: `${color}18`, color, border: `1px solid ${color}44`,
                      borderRadius: 8, padding: '7px 14px', fontSize: '0.78rem',
                      cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap',
                    }}
                  >{lbl}</button>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
