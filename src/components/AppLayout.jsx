import React from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

const navigation = [
  { to: '/', label: 'Workspace overview', icon: '⌂', end: true },
  { to: '/candidates', label: 'Candidates', icon: '♙' },
  { to: '/jobs', label: 'Job openings', icon: '▤' },
  { to: '/applications', label: 'Applications', icon: '↗' },
  { to: '/recommendations', label: 'Recommendations', icon: '✦' },
  { to: '/approvals', label: 'Pending approvals', icon: '✓' },
];

function AppLayout() {
  const location = useLocation();
  const isDashboard = location.pathname === '/';
  return (
    <div className={`app-layout${isDashboard ? ' dashboard-layout' : ''}`}>
      <aside className="sidebar">
        <NavLink className="brand" to="/" aria-label="TalentFlow home">
          <span className="brand-mark">T</span>TalentFlow
        </NavLink>
        <p className="sidebar-label">WORKSPACE</p>
        <nav className="side-nav" aria-label="Main navigation">
          {navigation.map((item) => <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `side-nav-link${isActive ? ' active' : ''}`}
          >
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </NavLink>)}
        </nav>
        <div className="sidebar-footer"><span className="online-dot" /> Recruiting workspace</div>
      </aside>
      <main className={`app-main${isDashboard ? ' dashboard-main' : ''}`}><Outlet /></main>
    </div>
  );
}

export default AppLayout;
