import React, { useState } from 'react';
import { api } from '../api.js';

function ApplicationsPage({ applications, candidates, jobs, loading, error, onRefresh }) {
  const [candidateId, setCandidateId] = useState('');
  const [jobId, setJobId] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [message, setMessage] = useState('');
  const [formError, setFormError] = useState('');
  const candidateNames = new Map(candidates.map((candidate) => [String(candidate.id), candidate.name]));
  const jobNames = new Map(jobs.map((job) => [String(job.id), job.title]));

  async function createApplication(event) {
    event.preventDefault();
    setMessage('');
    setFormError('');
    if (!candidateId || !jobId) return setFormError('Choose a candidate and a job to link them.');
    setSaving(true);
    try {
      await api.createApplication(candidateId, jobId);
      setCandidateId('');
      setJobId('');
      setMessage('Application added to pending approvals.');
      await onRefresh();
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteApplication(application) {
    const candidateName = candidateNames.get(String(application.candidate_id)) || `Candidate #${application.candidate_id}`;
    const jobTitle = jobNames.get(String(application.job_id)) || `Job #${application.job_id}`;
    if (!window.confirm(`Delete the application for ${candidateName} and ${jobTitle}? Any pending status or review approvals will also be removed.`)) return;
    setDeletingId(String(application.id));
    setFormError('');
    setMessage('');
    try {
      await api.deleteApplication(application.id);
      setMessage('Application deleted.');
      await onRefresh();
    } catch (deleteError) {
      setFormError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-content">
      <header className="page-title-row"><div><p className="eyebrow">PIPELINE</p><h1>Applications</h1><p className="page-subtitle">Link candidates to roles and track recruiter decisions.</p></div><span className="count-pill large-count">{applications.length} applications</span></header>
      {message && <div className="alert success" role="status">{message}</div>}
      {formError && <div className="alert error" role="alert">{formError}</div>}
      {error && <div className="alert error" role="alert">{error}<button className="retry-button" onClick={onRefresh}>Try again</button></div>}
      <section className="panel page-form-panel"><div className="panel-heading"><div><span className="section-icon icon-green">↗</span><div><h3>Link a candidate to a job</h3><p>New applications start as pending and enter the approval queue.</p></div></div></div>
        <form className="application-form" onSubmit={createApplication}><label>Candidate<select value={candidateId} onChange={(event) => setCandidateId(event.target.value)}><option value="">Choose a candidate</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.email}</option>)}</select></label><span className="link-symbol">→</span><label>Job opening<select value={jobId} onChange={(event) => setJobId(event.target.value)}><option value="">Choose a job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label><button className="button button-primary" disabled={saving || !jobs.length || !candidates.length}>{saving ? 'Saving…' : 'Create application'}</button></form>
      </section>
      <section className="panel page-list-panel"><div className="panel-heading"><div><div><h3>Application list</h3><p>Application outcomes are decided from Pending approvals.</p></div></div><span className="count-pill">{applications.length}</span></div>
        {loading && <p className="loading-line"><span className="spinner" /> Loading applications…</p>}
        {!loading && !error && !applications.length && <p className="empty-state">No applications yet. Link a candidate to a job above.</p>}
        {!!applications.length && <div className="table-wrap"><table><thead><tr><th>Candidate</th><th>Job opening</th><th>Status</th><th>Created</th><th>Actions</th></tr></thead><tbody>{applications.map((application) => <tr key={application.id}><td>{candidateNames.get(String(application.candidate_id)) || `Candidate #${application.candidate_id}`}</td><td>{jobNames.get(String(application.job_id)) || `Job #${application.job_id}`}</td><td><span className={`status-pill status-${application.status || 'pending'}`}>{String(application.status || 'pending').replaceAll('_', ' ')}</span></td><td>{application.created_at ? new Date(application.created_at).toLocaleDateString() : '—'}</td><td><button className="delete-button" onClick={() => deleteApplication(application)} disabled={deletingId !== null} aria-label={`Delete application for ${candidateNames.get(String(application.candidate_id)) || `candidate ${application.candidate_id}`}`}>{deletingId === String(application.id) ? 'Deleting…' : 'Delete'}</button></td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}

export default ApplicationsPage;
