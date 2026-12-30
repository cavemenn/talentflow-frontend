import React, { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';
import ChatPanel from './ChatPanel.jsx';

const emptyJob = { title: '', description: '', required_skills: '', min_years: '0' };
const emptyCandidate = {
  name: '', email: '', skills: '', years_experience: '0',
  qualifications: '', experience: '', cv_text: '',
};

function skillList(value) {
  return value.split(',').map((skill) => skill.trim()).filter(Boolean);
}

function displaySkills(skills) {
  return Array.isArray(skills) && skills.length ? skills.join(', ') : 'No skills added';
}

function App() {
  const [jobs, setJobs] = useState([]);
  const [candidates, setCandidates] = useState([]);
  const [applications, setApplications] = useState([]);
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

  useEffect(() => { loadDashboard(); }, []);

  const jobNames = useMemo(() => new Map(jobs.map((job) => [String(job.id), job.title])), [jobs]);
  const candidateNames = useMemo(() => new Map(candidates.map((candidate) => [String(candidate.id), candidate.name])), [candidates]);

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
      await loadDashboard();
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
      <ChatPanel candidates={candidates} jobs={jobs} />
      <footer>TalentFlow <span>·</span> Recruiting workspace</footer>
    </main>
  );
}

export default App;
