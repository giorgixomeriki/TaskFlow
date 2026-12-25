/** How far words have come, by what the answers prove. Not a claim of fluency. */
export const STAGES = [
  ['Added', 'Added', 'Not answered yet'],
  ['Recognized', 'Learning', 'Not yet typed from memory'],
  ['Recalled', 'Recalled', 'Typed from memory'],
  ['Retained', 'Kept', 'Typed from memory after 3 weeks or more'],
];

export function StageMeter({ stages }) {
  const total = STAGES.reduce((sum, [key]) => sum + (stages[key] ?? 0), 0);
  const text = STAGES.filter(([key]) => stages[key]).map(([key, name]) => `${name}: ${stages[key]}`).join(', ');
  return (
    <div className="vs-meter" role="img" aria-label={text || 'None studied yet'} title={text || 'None studied yet'}>
      {total > 0 && STAGES.map(([key], i) => stages[key] > 0 && <i key={key} style={{ flex: stages[key], background: `var(--stage-${i + 1})` }} />)}
    </div>
  );
}
