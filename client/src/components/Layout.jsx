import { useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Navbar  from './Navbar';
import Sidebar from './Sidebar';

const isPhone = () => window.matchMedia('(max-width: 767px)').matches;

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(() => !isPhone());
  const { pathname } = useLocation();

  // On a phone the open menu covers the page, so choosing an item closes it.
  useEffect(() => {
    if (isPhone()) setSidebarOpen(false);
  }, [pathname]);

  return (
    <div
      style={{
        minHeight:     '100vh',
        display:       'flex',
        flexDirection: 'column',
        background:    'var(--bg)',
      }}
    >
      {/* Top navbar — full width */}
      <Navbar
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
      />

      {/* Below navbar: sidebar + main content */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>

        {/* Sidebar column — animates width */}
        <div
          className="app-sidebar"
          inert={sidebarOpen ? undefined : ''}
          style={{
            width:      sidebarOpen ? 220 : 0,
            flexShrink: 0,
            overflow:   'hidden',
            transition: 'width 0.22s cubic-bezier(0.4,0,0.2,1)',
          }}
        >
          <Sidebar open={sidebarOpen} />
        </div>
        {sidebarOpen && (
          <button type="button" className="app-sidebar-backdrop" aria-label="Close menu" onClick={() => setSidebarOpen(false)} />
        )}

        {/* Page content */}
        <main
          style={{
            flex:     1,
            overflowY: 'auto',
            minWidth:  0,
          }}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}
