import React, { useState } from 'react';
import { api } from '../api.js';
import { formatStatus } from '../utils.js';

function ApprovalsPage({ approvals, candidates, jobs, loading, error, onRefresh }) {
  const [confirmApprovalId, setConfirmApprovalId] = useState(null);
  const [confirmReview, setConfirmReview] = useState(null);
  const [workingId, setWorkingId] = useState(null);
  const [actionError, setActionError] = useState('');
  const [notice, setNotice] = useState('');
  const pending = approvals.filter((action) => action.status === 'pending');
  const candidateNames = new Map(candidates.map((candidate) => [String(candidate.id), candidate.name]));
  const jobNames = new Map(jobs.map((job) => [String(job.id), job.title]));

  async function decideAction(action, decision) {
    setWorkingId(String(action.id));
    setActionError('');
    setNotice('');
    try {
      const result = decision === 'approve' ? await api.approveAction(action.id) : await api.declineAction(action.id);
      setNotice(result.message || `Action ${decision === 'approve' ? 'approved' : 'declined'}.`);
      setConfirmApprovalId(null);
      await onRefresh();
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setWorkingId(null);
    }
  }

  async function resolveReview(action, status) {
    setWorkingId(String(action.id));
    setActionError('');
    setNotice('');
    try {
      const result = await api.resolveApplicationReview(action.id, status);
      setNotice(result.message || `Application marked ${formatStatus(status)}.`);
      setConfirmReview(null);
      await onRefresh();
    } catch (requestError) {
      setActionError(requestError.message);
    } finally {
      setWorkingId(null);
    }
  }

  return (
    <div className="page-content">
      <header className="page-title-row"><div><p className="eyebrow">RECRUITER DECISIONS</p><h1>Pending approvals</h1><p className="page-subtitle">Choose which proposed changes should take effect.</p></div><span className="count-pill large-count">{pending.length} waiting</span></header>
      {notice && <div className="alert success" role="status">{notice}</div>}
      {actionError && <div className="alert error" role="alert">{actionError}</div>}
      {error && <div className="alert error" role="alert">Could not load approvals: {error}<button className="retry-button" onClick={onRefresh}>Try again</button></div>}
      <section className="panel page-list-panel"><div className="panel-heading"><div><div><h3>Approval queue</h3><p>Application review and outreach requests.</p></div></div><span className="count-pill">{pending.length}</span></div>
        {loading && <p className="loading-line"><span className="spinner" /> Loading pending approvals…</p>}
        {!loading && !error && !pending.length && <p className="empty-state">There are no pending approvals.</p>}
        {!loading && pending.map((action) => {
          const target = action.target || {};
          const isOutreach = action.action_type === 'outreach_approval';
          const isReview = action.action_type === 'application_review';
          const candidateName = candidateNames.get(String(target.candidate_id)) || `Candidate #${target.candidate_id || 'unknown'}`;
          const jobTitle = jobNames.get(String(target.job_id)) || `Job #${target.job_id || 'unknown'}`;
          const isWorking = workingId === String(action.id);
          return <article className="approval-card" key={action.id}>
            <div className="approval-card-heading"><div><span className="approval-type">{isOutreach ? 'Outreach approval' : isReview ? 'Application review' : 'Application status change'}</span><h4>{candidateName} <span>·</span> {jobTitle}</h4></div><span className="approval-state pending">Pending</span></div>
            {isOutreach ? <p className="approval-explanation">Approving marks this outreach as approved. It will not send the message.</p> : isReview ? <p className="approval-explanation">Choose an outcome for the application, currently <strong>{formatStatus(target.status)}</strong>.</p> : <p className="approval-explanation">Approving changes the application from <strong>{formatStatus(target.status)}</strong> to <strong>{formatStatus(action.requested_status)}</strong>.</p>}
            {isOutreach && target.customized_outreach_message && <div className="recommendation-outreach"><span className="evaluation-label">Message awaiting approval</span><p>{target.customized_outreach_message}</p></div>}
            {isReview && confirmReview?.id === String(action.id) && <div className="approval-confirm" role="group" aria-label="Confirm application decision"><p>Are you sure you want to mark this application <strong>{formatStatus(confirmReview.status)}</strong>?</p><button className={`button ${confirmReview.status === 'rejected' ? 'button-danger' : 'button-primary'}`} onClick={() => resolveReview(action, confirmReview.status)} disabled={workingId !== null}>{isWorking ? 'Saving…' : 'Confirm outcome'}</button><button className="button button-quiet" onClick={() => setConfirmReview(null)} disabled={isWorking}>Cancel</button></div>}
            {!isReview && confirmApprovalId === String(action.id) && <div className="approval-confirm" role="group" aria-label="Confirm approval"><p>Are you sure you want to approve this change?</p><button className="button button-primary" onClick={() => decideAction(action, 'approve')} disabled={workingId !== null}>{isWorking ? 'Approving…' : 'Confirm approval'}</button><button className="button button-quiet" onClick={() => setConfirmApprovalId(null)} disabled={isWorking}>Cancel</button></div>}
            {isReview
              ? <div className="approval-actions"><button className="button button-primary" onClick={() => setConfirmReview({ id: String(action.id), status: 'selected_for_interview' })} disabled={workingId !== null || confirmReview !== null || confirmApprovalId !== null}>Select for interview</button><button className="button button-danger" onClick={() => setConfirmReview({ id: String(action.id), status: 'rejected' })} disabled={workingId !== null || confirmReview !== null || confirmApprovalId !== null}>Reject</button></div>
              : <div className="approval-actions"><button className="button button-primary" onClick={() => setConfirmApprovalId(String(action.id))} disabled={workingId !== null || confirmApprovalId !== null || confirmReview !== null}>Approve</button><button className="button button-quiet" onClick={() => decideAction(action, 'decline')} disabled={workingId !== null || confirmApprovalId !== null || confirmReview !== null}>Decline</button></div>}
          </article>;
        })}
      </section>
    </div>
  );
}

export default ApprovalsPage;
