import React, { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import ChatPanel from './ChatPanel.jsx';

const emptyJob = { title: '', description: '', required_skills: '', min_years: '0' };
const emptyCandidate = {
  name: '', email: '', skills: '', years_experience: '0',
  qualifications: '', experience: '', cv_text: '',
};
const emptyRecommendation = {
  candidateId: '', jobId: '', skill_match_score: '0', matched_skills: '', missing_skills: '',
  relevant_experience: '', recommendation_reason: '', customized_outreach_message: '',
};

function skillList(value) {
  return value.split(',').map((skill) => skill.trim()).filter(Boolean);
}

function displaySkills(skills) {
  return Array.isArray(skills) && skills.length ? skills.join(', ') : 'No skills added';
}

function formatStatus(status) {
  return String(status || 'pending').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function App() {
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [applications, setApplications] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  const [approvals, setApprovals] = useState([]);
  const [recommendationsLoading, setRecommendationsLoading] = useState(true);
  const [approvalsLoading, setApprovalsLoading] = useState(true);
  const [recommendationsError, setRecommendationsError] = useState('');
  const [approvalsError, setApprovalsError] = useState('');
  const [approvalNotice, setApprovalNotice] = useState('');
  const [decisionError, setDecisionError] = useState('');
  const [confirmApprovalId, setConfirmApprovalId] = useState(null);
  const [decidingActionId, setDecidingActionId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [jobForm, setJobForm] = useState(emptyJob);
  const [candidateForm, setCandidateForm] = useState(emptyCandidate);
  const [editingJob, setEditingJob] = useState(null);
  const [editingCandidate, setEditingCandidate] = useState(null);
  const [applicationForm, setApplicationForm] = useState({ candidateId: '', jobId: '' });
  const [recommendationForm, setRecommendationForm] = useState(emptyRecommendation);
  const [recommendationSaving, setRecommendationSaving] = useState(false);
  const [recommendationFormError, setRecommendationFormError] = useState('');
  const [recommendationNotice, setRecommendationNotice] = useState('');
  const [confirmReview, setConfirmReview] = useState(null);

  async function loadDashboard() {
    setLoading(true);
    setLoadError('');
    try {
      const [nextJobs, nextCandidates, nextApplications] = await Promise.all([
        api.getJobs(), api.getCandidates(), api.getApplications(),
      ]);
      setJobs(nextJobs);
      setCandidates(nextCandidates);
      setApplications(nextApplications);
    } catch (error) {
      setLoadError(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function refreshReviewLists() {
    setRecommendationsLoading(true);
    setApprovalsLoading(true);
    setRecommendationsError('');
    setApprovalsError('');
    const [recommendationResult, approvalResult] = await Promise.allSettled([
      api.getRecommendations(),
      api.getApprovals(),
    ]);
    if (recommendationResult.status === 'fulfilled') setRecommendations(recommendationResult.value);
    else setRecommendationsError(recommendationResult.reason.message);
    if (approvalResult.status === 'fulfilled') setApprovals(approvalResult.value);
    else setApprovalsError(approvalResult.reason.message);
    setRecommendationsLoading(false);
    setApprovalsLoading(false);
  }

  useEffect(() => {
    loadDashboard();
    refreshReviewLists();
  }, []);

  const jobNames = useMemo(() => new Map(jobs.map((job) => [String(job.id), job.title])), [jobs]);
  const candidateNames = useMemo(() => new Map(candidates.map((candidate) => [String(candidate.id), candidate.name])), [candidates]);
  const pendingApprovals = approvals.filter((action) => action.status === 'pending');
  const pendingOutreachIds = new Set(pendingApprovals.filter((action) => action.action_type === 'outreach_approval').map((action) => String(action.target_id)));

  async function decideAction(action, decision) {
    setDecidingActionId(String(action.id));
    setDecisionError('');
    setApprovalNotice('');
    try {
      const result = decision === 'approve'
        ? await api.approveAction(action.id)
        : await api.declineAction(action.id);
      setApprovalNotice(result.message || `Action ${decision === 'approve' ? 'approved' : 'declined'}.`);
      setConfirmApprovalId(null);
      await refreshReviewLists();
    } catch (error) {
      setDecisionError(error.message);
    } finally {
      setDecidingActionId(null);
    }
  }

  async function resolveApplicationReview(action, status) {
    setDecidingActionId(String(action.id));
    setDecisionError('');
    setApprovalNotice('');
    try {
      const result = await api.resolveApplicationReview(action.id, status);
      setApprovalNotice(result.message || `Application marked ${formatStatus(status)}.`);
      setConfirmReview(null);
      await Promise.all([loadDashboard(), refreshReviewLists()]);
    } catch (error) {
      setDecisionError(error.message);
    } finally {
      setDecidingActionId(null);
    }
  }

  async function saveManualRecommendation(event) {
    event.preventDefault();
    setRecommendationFormError('');
    const score = Number(recommendationForm.skill_match_score);
    if (!recommendationForm.candidateId || !recommendationForm.jobId) {
      setRecommendationFormError('Choose a candidate and a job.');
      return;
    }
    if (!Number.isInteger(score) || score < 0 || score > 100) {
      setRecommendationFormError('Score must be a whole number from 0 to 100.');
      return;
    }
    setRecommendationSaving(true);
    try {
      await api.createRecommendation({
        candidate_id: Number(recommendationForm.candidateId),
        job_id: Number(recommendationForm.jobId),
        skill_match_score: score,
        matched_skills: skillList(recommendationForm.matched_skills),
        missing_skills: skillList(recommendationForm.missing_skills),
        relevant_experience: recommendationForm.relevant_experience.trim(),
        recommendation_reason: recommendationForm.recommendation_reason.trim(),
        customized_outreach_message: recommendationForm.customized_outreach_message.trim(),
      });
      setRecommendationForm(emptyRecommendation);
      await refreshReviewLists();
      setRecommendationNotice('Manual recommendation saved.');
    } catch (error) {
      setRecommendationFormError(error.message);
    } finally {
      setRecommendationSaving(false);
    }
  }

  async function requestOutreachApproval(recommendation) {
    setDecidingActionId(`outreach-${recommendation.id}`);
    setDecisionError('');
    try {
      const result = await api.requestOutreachApproval(recommendation.id);
      setApprovalNotice(result.message || 'Outreach approval requested.');
      await refreshReviewLists();
    } catch (error) {
      setDecisionError(error.message);
    } finally {
      setDecidingActionId(null);
    }
  }

  function clearMessages() {
    setNotice('');
    setFormError('');
  }

  function startJobEdit(job) {
    clearMessages();
    setEditingJob(job.id);
    setJobForm({
      title: job.title,
      description: job.description,
      required_skills: (job.required_skills || []).join(', '),
      min_years: String(job.min_years ?? 0),
    });
  }

  function startCandidateEdit(candidate) {
    clearMessages();
    setEditingCandidate(candidate.id);
    setCandidateForm({
      name: candidate.name,
      email: candidate.email,
      skills: (candidate.skills || []).join(', '),
      years_experience: String(candidate.years_experience ?? 0),
      qualifications: candidate.qualifications || '',
      experience: candidate.experience || '',
      cv_text: candidate.cv_text || '',
    });
  }

  async function saveJob(event) {
    event.preventDefault();
    clearMessages();
    const payload = {
      title: jobForm.title.trim(),
      description: jobForm.description.trim(),
      required_skills: skillList(jobForm.required_skills),
      min_years: Number(jobForm.min_years),
    };
    if (!payload.title || !payload.description) return setFormError('Add a job title and description.');
    if (!Number.isInteger(payload.min_years) || payload.min_years < 0) return setFormError('Minimum years must be a whole number of 0 or more.');

    setSaving(true);
    try {
      if (editingJob) await api.updateJob(editingJob, payload);
      else await api.createJob(payload);
      setJobForm(emptyJob);
      setEditingJob(null);
      setNotice(editingJob ? 'Job updated.' : 'Job added.');
      await loadDashboard();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function saveCandidate(event) {
    event.preventDefault();
    clearMessages();
    const payload = {
      name: candidateForm.name.trim(),
      email: candidateForm.email.trim(),
      skills: skillList(candidateForm.skills),
      years_experience: Number(candidateForm.years_experience),
      qualifications: candidateForm.qualifications,
      experience: candidateForm.experience,
      cv_text: candidateForm.cv_text,
    };
    if (!payload.name || !payload.email) return setFormError('Add a candidate name and email.');
    if (!/^\S+@\S+\.\S+$/.test(payload.email)) return setFormError('Enter a valid email address.');
    if (!Number.isInteger(payload.years_experience) || payload.years_experience < 0) return setFormError('Years of experience must be a whole number of 0 or more.');

    setSaving(true);
    try {
      if (editingCandidate) await api.updateCandidate(editingCandidate, payload);
      else await api.createCandidate(payload);
      setCandidateForm(emptyCandidate);
      setEditingCandidate(null);
      setNotice(editingCandidate ? 'Candidate updated.' : 'Candidate added.');
      await loadDashboard();
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function linkApplication(event) {
    event.preventDefault();
    clearMessages();
    if (!applicationForm.candidateId || !applicationForm.jobId) {
      return setFormError('Choose a candidate and a job to link them.');
    }
    setSaving(true);
    try {
      await api.createApplication(applicationForm.candidateId, applicationForm.jobId);
      setApplicationForm({ candidateId: '', jobId: '' });
      setNotice('Application added.');
      await Promise.all([loadDashboard(), refreshReviewLists()]);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <main className="page-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="TalentFlow home"><span className="brand-mark">T</span>TalentFlow</a>
        <span className="topbar-label">Recruiting workspace</span>
      </header>

      <section className="welcome" id="top">
        <div>
          <p className="eyebrow">WORKSPACE OVERVIEW</p>
          <h1>Recruiting dashboard</h1>
          <p className="subtitle">Manage your open roles, candidate profiles, and applications in one place.</p>
        </div>
        <button className="button button-quiet" onClick={loadDashboard} disabled={loading}>↻ <span>Refresh</span></button>
      </section>

      <section className="stats-grid" aria-label="Workspace totals">
        <div className="stat-card"><span className="stat-icon icon-blue">▤</span><div><span className="stat-label">Open roles</span><strong>{jobs.length}</strong></div></div>
        <div className="stat-card"><span className="stat-icon icon-purple">♙</span><div><span className="stat-label">Candidates</span><strong>{candidates.length}</strong></div></div>
        <div className="stat-card"><span className="stat-icon icon-green">↗</span><div><span className="stat-label">Applications</span><strong>{applications.length}</strong></div></div>
      </section>

      {notice && <div className="alert success" role="status">{notice}<button onClick={() => setNotice('')} aria-label="Dismiss message">×</button></div>}
      {formError && <div className="alert error" role="alert">{formError}<button onClick={() => setFormError('')} aria-label="Dismiss error">×</button></div>}
      {loading && <div className="loading-line"><span className="spinner" /> Loading your workspace…</div>}
      {loadError && <div className="alert error" role="alert">{loadError}<button className="retry-button" onClick={loadDashboard}>Try again</button></div>}

      <section className="section-heading">
        <div><p className="eyebrow">YOUR PIPELINE</p><h2>Manage records</h2></div>
        <span className="small-note">Add a job or candidate, then connect them with an application.</span>
      </section>

      <div className="management-grid">
        <section className="panel">
          <div className="panel-heading"><div><span className="section-icon icon-blue">▤</span><div><h3>Job openings</h3><p>Create and update the roles you’re hiring for.</p></div></div><span className="count-pill">{jobs.length}</span></div>
          <form className="record-form" onSubmit={saveJob}>
            <div className="form-title-row"><strong>{editingJob ? 'Edit job' : 'Add a job'}</strong>{editingJob && <button type="button" className="text-button" onClick={() => { setEditingJob(null); setJobForm(emptyJob); }}>Cancel edit</button>}</div>
            <label>Job title<input value={jobForm.title} onChange={(event) => setJobForm({ ...jobForm, title: event.target.value })} placeholder="e.g. Product Designer" required /></label>
            <label>Description<textarea value={jobForm.description} onChange={(event) => setJobForm({ ...jobForm, description: event.target.value })} placeholder="What will this person work on?" rows="3" required /></label>
            <div className="form-row">
              <label>Required skills <span className="hint">comma separated</span><input value={jobForm.required_skills} onChange={(event) => setJobForm({ ...jobForm, required_skills: event.target.value })} placeholder="React, UX research" /></label>
              <label>Minimum years<input type="number" min="0" step="1" value={jobForm.min_years} onChange={(event) => setJobForm({ ...jobForm, min_years: event.target.value })} /></label>
            </div>
            <button className="button button-primary form-submit" disabled={saving}>{saving ? 'Saving…' : editingJob ? 'Save changes' : '+ Add job'}</button>
          </form>
          <div className="record-list">
            <div className="list-heading"><strong>All jobs</strong><span>{jobs.length} total</span></div>
            {!loading && !jobs.length && <p className="empty-state">No jobs yet. Add your first role above.</p>}
            {jobs.map((job) => <article className="record-card" key={job.id}>
              <div className="record-top"><div><h4>{job.title}</h4><p className="record-sub">{job.min_years ?? 0}+ years experience</p></div><button className="edit-button" onClick={() => startJobEdit(job)}>Edit</button></div>
              <p className="record-description">{job.description}</p>
              <div className="chips">{job.required_skills?.length ? job.required_skills.map((skill) => <span className="chip" key={skill}>{skill}</span>) : <span className="muted">No required skills listed</span>}</div>
            </article>)}
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading"><div><span className="section-icon icon-purple">♙</span><div><h3>Candidates</h3><p>Keep candidate details and skills up to date.</p></div></div><span className="count-pill">{candidates.length}</span></div>
          <form className="record-form" onSubmit={saveCandidate}>
            <div className="form-title-row"><strong>{editingCandidate ? 'Edit candidate' : 'Add a candidate'}</strong>{editingCandidate && <button type="button" className="text-button" onClick={() => { setEditingCandidate(null); setCandidateForm(emptyCandidate); }}>Cancel edit</button>}</div>
            <div className="form-row">
              <label>Full name<input value={candidateForm.name} onChange={(event) => setCandidateForm({ ...candidateForm, name: event.target.value })} placeholder="e.g. Jordan Lee" required /></label>
              <label>Email address<input type="email" value={candidateForm.email} onChange={(event) => setCandidateForm({ ...candidateForm, email: event.target.value })} placeholder="jordan@example.com" required /></label>
            </div>
            <div className="form-row">
              <label>Skills <span className="hint">comma separated</span><input value={candidateForm.skills} onChange={(event) => setCandidateForm({ ...candidateForm, skills: event.target.value })} placeholder="React, TypeScript" /></label>
              <label>Years experience<input type="number" min="0" step="1" value={candidateForm.years_experience} onChange={(event) => setCandidateForm({ ...candidateForm, years_experience: event.target.value })} /></label>
            </div>
            <details className="optional-fields"><summary>Qualifications and experience details</summary>
              <label>Qualifications<input value={candidateForm.qualifications} onChange={(event) => setCandidateForm({ ...candidateForm, qualifications: event.target.value })} placeholder="Degree, certifications…" /></label>
              <label>Experience<textarea value={candidateForm.experience} onChange={(event) => setCandidateForm({ ...candidateForm, experience: event.target.value })} rows="2" /></label>
              <label>CV text<textarea value={candidateForm.cv_text} onChange={(event) => setCandidateForm({ ...candidateForm, cv_text: event.target.value })} rows="2" /></label>
            </details>
            <button className="button button-primary form-submit" disabled={saving}>{saving ? 'Saving…' : editingCandidate ? 'Save changes' : '+ Add candidate'}</button>
          </form>
          <div className="record-list">
            <div className="list-heading"><strong>All candidates</strong><span>{candidates.length} total</span></div>
            {!loading && !candidates.length && <p className="empty-state">No candidates yet. Add a profile above.</p>}
            {candidates.map((candidate) => <article className="record-card candidate-card" key={candidate.id}>
              <div className="record-top"><div className="candidate-identity"><span className="avatar">{candidate.name?.trim().charAt(0).toUpperCase() || '?'}</span><div><h4>{candidate.name}</h4><p className="record-sub">{candidate.email}</p></div></div><button className="edit-button" onClick={() => startCandidateEdit(candidate)}>Edit</button></div>
              <div className="candidate-meta"><span>{candidate.years_experience ?? 0} years experience</span>{candidate.qualifications && <span>{candidate.qualifications}</span>}</div>
              <p className="candidate-skills">{displaySkills(candidate.skills)}</p>
            </article>)}
          </div>
        </section>
      </div>

      <section className="panel applications-panel">
        <div className="panel-heading"><div><span className="section-icon icon-green">↗</span><div><h3>Applications</h3><p>Link a candidate to a job opening to start tracking an application.</p></div></div><span className="count-pill">{applications.length}</span></div>
        <form className="application-form" onSubmit={linkApplication}>
          <label>Candidate<select value={applicationForm.candidateId} onChange={(event) => setApplicationForm({ ...applicationForm, candidateId: event.target.value })}><option value="">Choose a candidate</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name} · {candidate.email}</option>)}</select></label>
          <span className="link-symbol">→</span>
          <label>Job opening<select value={applicationForm.jobId} onChange={(event) => setApplicationForm({ ...applicationForm, jobId: event.target.value })}><option value="">Choose a job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label>
          <button className="button button-primary" disabled={saving || !jobs.length || !candidates.length}>{saving ? 'Saving…' : 'Create application'}</button>
        </form>
        {!loading && !applications.length && <p className="empty-state applications-empty">No applications yet. Choose a candidate and job above to link them.</p>}
        {!!applications.length && <div className="table-wrap"><table><thead><tr><th>Candidate</th><th>Job opening</th><th>Status</th><th>Created</th></tr></thead><tbody>{applications.map((application) => <tr key={application.id}><td>{candidateNames.get(String(application.candidate_id)) || `Candidate #${application.candidate_id}`}</td><td>{jobNames.get(String(application.job_id)) || `Job #${application.job_id}`}</td><td><span className="status-pill">{application.status || 'pending'}</span></td><td>{application.created_at ? new Date(application.created_at).toLocaleDateString() : '—'}</td></tr>)}</tbody></table></div>}
      </section>

      <section className="panel review-panel">
        <div className="panel-heading"><div><span className="section-icon icon-purple">✦</span><div><h3>Recommendations</h3><p>AI evaluations and recommendations added by the recruiter.</p></div></div><span className="count-pill">{recommendations.length}</span></div>
        {recommendationNotice && <div className="review-success" role="status">{recommendationNotice}</div>}
        <details className="record-form recommendation-form">
          <summary><strong>+ Add a manual recommendation</strong></summary>
          <form onSubmit={saveManualRecommendation}>
            <div className="form-row">
              <label>Candidate<select value={recommendationForm.candidateId} onChange={(event) => setRecommendationForm({ ...recommendationForm, candidateId: event.target.value })}><option value="">Choose a candidate</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select></label>
              <label>Job opening<select value={recommendationForm.jobId} onChange={(event) => setRecommendationForm({ ...recommendationForm, jobId: event.target.value })}><option value="">Choose a job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label>
            </div>
            <label>Skill match score (0–100)<input type="number" min="0" max="100" step="1" value={recommendationForm.skill_match_score} onChange={(event) => setRecommendationForm({ ...recommendationForm, skill_match_score: event.target.value })} /></label>
            <div className="form-row">
              <label>Matched skills <span className="hint">comma separated</span><input value={recommendationForm.matched_skills} onChange={(event) => setRecommendationForm({ ...recommendationForm, matched_skills: event.target.value })} /></label>
              <label>Missing skills <span className="hint">comma separated</span><input value={recommendationForm.missing_skills} onChange={(event) => setRecommendationForm({ ...recommendationForm, missing_skills: event.target.value })} /></label>
            </div>
            <label>Relevant experience<textarea rows="2" value={recommendationForm.relevant_experience} onChange={(event) => setRecommendationForm({ ...recommendationForm, relevant_experience: event.target.value })} /></label>
            <label>Recommendation reason<textarea rows="2" value={recommendationForm.recommendation_reason} onChange={(event) => setRecommendationForm({ ...recommendationForm, recommendation_reason: event.target.value })} /></label>
            <label>Outreach message<textarea rows="3" value={recommendationForm.customized_outreach_message} onChange={(event) => setRecommendationForm({ ...recommendationForm, customized_outreach_message: event.target.value })} /></label>
            {recommendationFormError && <p className="form-inline-error" role="alert">{recommendationFormError}</p>}
            <button className="button button-primary form-submit" disabled={recommendationSaving || !candidates.length || !jobs.length}>{recommendationSaving ? 'Saving…' : 'Save recommendation'}</button>
          </form>
        </details>
        {recommendationsLoading && <div className="loading-line"><span className="spinner" /> Loading recommendations…</div>}
        {recommendationsError && <div className="review-error" role="alert">Could not load recommendations: {recommendationsError}<button className="text-button" onClick={refreshReviewLists}>Try again</button></div>}
        {!recommendationsLoading && !recommendationsError && !recommendations.length && <p className="empty-state">No saved recommendations yet.</p>}
        {!recommendationsLoading && recommendations.map((recommendation) => <article className="recommendation-card" key={recommendation.id}>
          <div className="recommendation-top"><div><h4>{candidateNames.get(String(recommendation.candidate_id)) || `Candidate #${recommendation.candidate_id}`}</h4><p className="record-sub">For {jobNames.get(String(recommendation.job_id)) || `Job #${recommendation.job_id}`}</p></div><div className="recommendation-badges"><span className="score-badge"><strong>{recommendation.skill_match_score}%</strong><span>skill match</span></span><span className={`approval-state ${recommendation.outreach_approved ? 'approved' : 'not-approved'}`}>{recommendation.outreach_approved ? 'Outreach approved' : 'Outreach not approved'}</span></div></div>
          <div className="recommendation-skills"><div><span className="evaluation-label">Matched skills</span><p>{displaySkills(recommendation.matched_skills)}</p></div><div><span className="evaluation-label">Missing skills</span><p>{displaySkills(recommendation.missing_skills)}</p></div></div>
          <div className="recommendation-detail"><span className="evaluation-label">Recommendation reason</span><p>{recommendation.recommendation_reason || 'No reason provided.'}</p></div>
          <div className="recommendation-detail"><span className="evaluation-label">Relevant experience</span><p>{recommendation.relevant_experience || 'No experience details provided.'}</p></div>
          <div className="recommendation-outreach"><span className="evaluation-label">Outreach message</span><p>{recommendation.customized_outreach_message || 'No outreach message.'}</p></div>
          {!recommendation.outreach_approved && <div className="recommendation-request"><button className="button button-quiet" onClick={() => requestOutreachApproval(recommendation)} disabled={decidingActionId !== null || pendingOutreachIds.has(String(recommendation.id))}>{decidingActionId === `outreach-${recommendation.id}` ? 'Requesting…' : pendingOutreachIds.has(String(recommendation.id)) ? 'Approval requested' : 'Request outreach approval'}</button></div>}
        </article>)}
      </section>

      <section className="panel review-panel">
        <div className="panel-heading"><div><span className="section-icon icon-green">✓</span><div><h3>Pending Approvals</h3><p>Review proposed changes before they take effect.</p></div></div><span className="count-pill">{pendingApprovals.length}</span></div>
        {approvalNotice && <div className="review-success" role="status">{approvalNotice}</div>}
        {decisionError && <div className="review-error" role="alert">{decisionError}</div>}
        {approvalsLoading && <div className="loading-line"><span className="spinner" /> Loading pending approvals…</div>}
        {approvalsError && <div className="review-error" role="alert">Could not load pending approvals: {approvalsError}<button className="text-button" onClick={refreshReviewLists}>Try again</button></div>}
        {!approvalsLoading && !approvalsError && !pendingApprovals.length && <p className="empty-state">There are no pending approvals.</p>}
        {!approvalsLoading && pendingApprovals.map((action) => {
          const target = action.target || {};
          const isOutreach = action.action_type === 'outreach_approval';
          const isApplicationReview = action.action_type === 'application_review';
          const candidateId = target.candidate_id;
          const jobId = target.job_id;
          const candidateName = candidateNames.get(String(candidateId)) || `Candidate #${candidateId || 'unknown'}`;
          const jobTitle = jobNames.get(String(jobId)) || `Job #${jobId || 'unknown'}`;
          const isDeciding = decidingActionId === String(action.id);
          return <article className="approval-card" key={action.id}>
            <div className="approval-card-heading"><div><span className="approval-type">{isOutreach ? 'Outreach approval' : isApplicationReview ? 'Application review' : 'Application status change'}</span><h4>{candidateName} <span>·</span> {jobTitle}</h4></div><span className="approval-state pending">Pending</span></div>
            {isOutreach
              ? <p className="approval-explanation">Approving will mark this outreach as approved. It will not send the message.</p>
              : isApplicationReview
                ? <p className="approval-explanation">Choose the application outcome. The current status is <strong>{formatStatus(target.status)}</strong>.</p>
                : <p className="approval-explanation">Approving will change this application from <strong>{formatStatus(target.status)}</strong> to <strong>{formatStatus(action.requested_status)}</strong>.</p>}
            {isOutreach && target.customized_outreach_message && <div className="recommendation-outreach"><span className="evaluation-label">Message awaiting approval</span><p>{target.customized_outreach_message}</p></div>}
            {isApplicationReview && confirmReview?.id === String(action.id) && <div className="approval-confirm" role="group" aria-label="Confirm application decision"><p>Are you sure you want to mark this application <strong>{formatStatus(confirmReview.status)}</strong>?</p><button className={`button ${confirmReview.status === 'rejected' ? 'button-danger' : 'button-primary'}`} onClick={() => resolveApplicationReview(action, confirmReview.status)} disabled={decidingActionId !== null}>{isDeciding ? 'Saving…' : 'Confirm outcome'}</button><button className="button button-quiet" onClick={() => setConfirmReview(null)} disabled={isDeciding}>Cancel</button></div>}
            {confirmApprovalId === String(action.id) && <div className="approval-confirm" role="group" aria-label="Confirm approval"><p>Are you sure you want to approve this change?</p><button className="button button-primary" onClick={() => decideAction(action, 'approve')} disabled={decidingActionId !== null}>{isDeciding ? 'Approving…' : 'Confirm approval'}</button><button className="button button-quiet" onClick={() => setConfirmApprovalId(null)} disabled={isDeciding}>Cancel</button></div>}
            {isApplicationReview
              ? <div className="approval-actions"><button className="button button-primary" onClick={() => setConfirmReview({ id: String(action.id), status: 'selected_for_interview' })} disabled={decidingActionId !== null || confirmReview !== null || confirmApprovalId !== null}>Select for interview</button><button className="button button-danger" onClick={() => setConfirmReview({ id: String(action.id), status: 'rejected' })} disabled={decidingActionId !== null || confirmReview !== null || confirmApprovalId !== null}>Reject</button></div>
              : <div className="approval-actions"><button className="button button-primary" onClick={() => setConfirmApprovalId(String(action.id))} disabled={decidingActionId !== null || confirmApprovalId !== null || confirmReview !== null}>{isDeciding ? 'Approving…' : 'Approve'}</button><button className="button button-quiet" onClick={() => decideAction(action, 'decline')} disabled={decidingActionId !== null || confirmApprovalId !== null || confirmReview !== null}>{isDeciding ? 'Working…' : 'Decline'}</button></div>}
          </article>;
        })}
      </section>

      <ChatPanel candidates={candidates} jobs={jobs} onChatReply={refreshReviewLists} />
      <footer>TalentFlow <span>·</span> Recruiting workspace</footer>
    </main>
  );
}

export default App;
