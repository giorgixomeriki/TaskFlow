const PATHS = {
  search: 'M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16Zm10 2-4.3-4.3',
  close: 'M6 6l12 12M18 6 6 18',
  previous: 'm15 5-7 7 7 7',
  next: 'm9 5 7 7-7 7',
  sound: 'M4 9.5v5h3.5L12 19V5L7.5 9.5H4Zm12-1a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12',
  save: 'M6 4h12v17l-6-4.5L6 21V4Z',
  flag: 'M5 21V4h13l-2.5 4.5L18 13H5',
  plus: 'M12 5v14M5 12h14',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  filter: 'M4 6h16M7 12h10M10 18h4',
  settings: 'M4 7h9m5 0h2M4 17h3m5 0h8M15.5 4.5v5M9.5 14.5v5',
  minus: 'M5 12h14',
  undo: 'M8 5 3.5 9.5 8 14M4 9.5h10a5.5 5.5 0 0 1 0 11h-3',
  play: 'M7 4.5v15l12-7.5-12-7.5Z',
  calendar: 'M4 6h16v14H4V6Zm0 4.5h16M8.5 3.5v4M15.5 3.5v4',
  download: 'M12 4v11m-5-4.5 5 5 5-5M5 20h14',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Zm4 4.5h4',
  folder: 'M3 6h6l2 2.5h10V19H3V6Z',
  edit: 'M4 20l1-4L16.5 4.5l3 3L8 19l-4 1Z',
  up: 'm6 15 6-6 6 6',
  down: 'm6 9 6 6 6-6',
};

export default function Icon({ name, filled }) {
  return (
    <svg viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/** A button that is only an icon always has a name, as label and as tooltip. */
export function IconButton({ icon, label, on, filled, className = '', ...rest }) {
  return (
    <button type="button" className={`vs-icon${on ? ' is-on' : ''} ${className}`} aria-label={label} title={label} aria-pressed={on === undefined ? undefined : !!on} {...rest}>
      <Icon name={icon} filled={filled ?? on} />
    </button>
  );
}
