import { NavLink, Outlet, useLocation } from 'react-router-dom';
import './learn/learn.css';

const LINKS = [
  ['/english', 'Today', true],
  ['/english/mistakes', 'My mistakes'],
  ['/english/stories', 'Stories'],
  ['/english/review', 'Word review'],
  ['/english/vocabulary', 'Vocabulary'],
  ['/english/grammar', 'Grammar'],
  ['/english/reading', 'Reading'],
  ['/english/listening', 'Listening'],
  ['/english/writing', 'Writing'],
  ['/english/speaking', 'Speaking'],
  ['/english/progress', 'Progress'],
];

export default function EnglishLayout() {
  const { pathname } = useLocation();
  const inSession = pathname.startsWith('/english/learn/');

  return (
    <>
      {!inSession && (
        <nav className="en-nav" aria-label="English Coach">
          {LINKS.map(([to, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `en-nav-link${isActive ? ' is-active' : ''}`}>
              {label}
            </NavLink>
          ))}
        </nav>
      )}
      <Outlet />
    </>
  );
}
