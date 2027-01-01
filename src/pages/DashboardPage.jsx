import React from 'react';
import { Link } from 'react-router-dom';
import ChatPanel from '../ChatPanel.jsx';
import ConversationHistory from '../components/ConversationHistory.jsx';

function DashboardPage({ jobs, candidates, applications, pendingCount, coreLoading, coreError, onCoreRefresh, conversationId, onConversationChange, conversationRefreshKey, onChatReply }) {
  const stats = [
    { label: 'Open roles', value: jobs.length, icon: '▤', tone: 'blue', to: '/jobs' },
    { label: 'Candidates', value: candidates.length, icon: '♙', tone: 'purple', to: '/candidates' },
    { label: 'Applications', value: applications.length, icon: '↗', tone: 'green', to: '/applications' },
    { label: 'Pending approvals', value: pendingCount, icon: '✓', tone: 'amber', to: '/approvals' },
  ];

  return (
    <div className="page-content dashboard-page">
      <header className="page-title-row">
        <div><p className="eyebrow">WORKSPACE OVERVIEW</p><h1>Good to see you</h1><p className="page-subtitle">A quick view of your recruiting work and conversations.</p></div>
      </header>
      <section className="stats-grid dashboard-stats" aria-label="Workspace totals">
        {stats.map((stat) => <Link className="stat-card stat-link" to={stat.to} key={stat.label}>
          <span className={`stat-icon icon-${stat.tone}`}>{stat.icon}</span>
          <div><span className="stat-label">{stat.label}</span><strong>{stat.value}</strong></div>
          <span className="stat-arrow" aria-hidden="true">↗</span>
        </Link>)}
      </section>
      {coreLoading && <p className="loading-line"><span className="spinner" /> Loading your workspace…</p>}
      {coreError && <div className="alert error" role="alert">{coreError}<button className="retry-button" onClick={onCoreRefresh}>Try again</button></div>}
      <section className="dashboard-columns">
        <ChatPanel
          candidates={candidates}
          jobs={jobs}
          conversationId={conversationId}
          onConversationChange={onConversationChange}
          onChatReply={onChatReply}
        />
        <ConversationHistory
          activeId={conversationId}
          onSelect={onConversationChange}
          refreshKey={conversationRefreshKey}
        />
      </section>
    </div>
  );
}

export default DashboardPage;
