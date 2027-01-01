import React, { useEffect, useMemo, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import AppLayout from './components/AppLayout.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import CandidatesPage from './pages/CandidatesPage.jsx';
import JobsPage from './pages/JobsPage.jsx';
import ApplicationsPage from './pages/ApplicationsPage.jsx';
import RecommendationsPage from './pages/RecommendationsPage.jsx';
import ApprovalsPage from './pages/ApprovalsPage.jsx';

const CONVERSATION_KEY = 'talentflow-conversation-id';

function NotFoundPage() {
  return <section className="panel not-found"><p className="eyebrow">NOT FOUND</p><h1>That page isn’t here.</h1><Link className="button button-primary" to="/">Back to workspace</Link></section>;
}

function App() {
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [applications, setApplications] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [coreLoading, setCoreLoading] = useState(true);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);
  const [approvalsLoading, setApprovalsLoading] = useState(true);
  const [coreError, setCoreError] = useState('');
  const [recommendationsError, setRecommendationsError] = useState('');
  const [approvalsError, setApprovalsError] = useState('');
  const [conversationId, setConversationId] = useState(() => localStorage.getItem(CONVERSATION_KEY));
  const [conversationRefreshKey, setConversationRefreshKey] = useState(0);

  async function loadCore() {
    setCoreLoading(true);
    setCoreError('');
    try {
      const [nextJobs, nextCandidates, nextApplications] = await Promise.all([
        api.getJobs(), api.getCandidates(), api.getApplications(),
      ]);
      setJobs(nextJobs);
      setCandidates(nextCandidates);
      setApplications(nextApplications);
    } catch (error) {
      setCoreError(error.message);
    } finally {
      setCoreLoading(false);
    }
  }

  async function refreshReviewLists() {
    setRecommendationsLoading(true);
    setApprovalsLoading(true);
    setRecommendationsError('');
    setApprovalsError('');
    const [recommendationResult, approvalResult] = await Promise.allSettled([
      api.getRecommendations(), api.getApprovals(),
    ]);
    if (recommendationResult.status === 'fulfilled') setRecommendations(recommendationResult.value);
    else setRecommendationsError(recommendationResult.reason.message);
    if (approvalResult.status === 'fulfilled') setApprovals(approvalResult.value);
    else setApprovalsError(approvalResult.reason.message);
    setRecommendationsLoading(false);
    setApprovalsLoading(false);
  }

  useEffect(() => {
    loadCore();
    refreshReviewLists();
  }, []);

  useEffect(() => {
    if (conversationId) localStorage.setItem(CONVERSATION_KEY, String(conversationId));
    else localStorage.removeItem(CONVERSATION_KEY);
  }, [conversationId]);

  const pendingApprovals = useMemo(() => approvals.filter((action) => action.status === 'pending'), [approvals]);

  async function handleChatReply() {
    setConversationRefreshKey((value) => value + 1);
    await refreshReviewLists();
  }

  async function refreshApplicationData() {
    await Promise.all([loadCore(), refreshReviewLists()]);
  }

  async function refreshCascadeData() {
    await Promise.all([loadCore(), refreshReviewLists()]);
  }

  async function refreshApprovalData() {
    await Promise.all([loadCore(), refreshReviewLists()]);
  }

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage
          jobs={jobs}
          candidates={candidates}
          applications={applications}
          pendingCount={pendingApprovals.length}
          coreLoading={coreLoading}
          coreError={coreError}
          onCoreRefresh={loadCore}
          conversationId={conversationId}
          onConversationChange={setConversationId}
          conversationRefreshKey={conversationRefreshKey}
          onChatReply={handleChatReply}
        />} />
        <Route path="/candidates" element={<CandidatesPage candidates={candidates} loading={coreLoading} error={coreError} onRefresh={refreshCascadeData} />} />
        <Route path="/jobs" element={<JobsPage jobs={jobs} loading={coreLoading} error={coreError} onRefresh={refreshCascadeData} />} />
        <Route path="/applications" element={<ApplicationsPage applications={applications} candidates={candidates} jobs={jobs} loading={coreLoading} error={coreError} onRefresh={refreshApplicationData} />} />
        <Route path="/recommendations" element={<RecommendationsPage recommendations={recommendations} candidates={candidates} jobs={jobs} pendingApprovals={pendingApprovals} loading={recommendationsLoading} error={recommendationsError} onRefresh={refreshReviewLists} />} />
        <Route path="/approvals" element={<ApprovalsPage approvals={approvals} candidates={candidates} jobs={jobs} loading={approvalsLoading} error={approvalsError} onRefresh={refreshApprovalData} />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
