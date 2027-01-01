import React, { useState } from 'react';
import { api } from '../api.js';
import { skillList } from '../utils.js';

const blankJob = { title: '', description: '', required_skills: '', min_years: '0' };

function JobsPage({ jobs, loading, error, onRefresh }) {
  const [form, setForm] = useState(blankJob);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  function editJob(job) {
    setEditingId(job.id);
    setForm({ title: job.title || '', description: job.description || '', required_skills: (job.required_skills || []).join(', '), min_years: String(job.min_years ?? 0) });
    setFormError('');
    setNotice('');
  }

  async function saveJob(event) {
    event.preventDefault();
    setFormError('');
    setNotice('');
    const payload = { title: form.title.trim(), description: form.description.trim(), required_skills: skillList(form.required_skills), min_years: Number(form.min_years) };
    if (!payload.title || !payload.description) return setFormError('Add a job title and description.');
    if (!Number.isInteger(payload.min_years) || payload.min_years < 0) return setFormError('Minimum years must be a whole number of 0 or more.');
    setSaving(true);
    try {
      if (editingId) await api.updateJob(editingId, payload);
      else await api.createJob(payload);
      setForm(blankJob);
      setEditingId(null);
      setNotice(editingId ? 'Job updated.' : 'Job added.');
      await onRefresh();
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteJob(job) {
    const confirmed = window.confirm(`Delete ${job.title}? Its applications, recommendations, and related pending approvals will also be removed.`);
    if (!confirmed) return;
    setDeletingId(String(job.id));
    setFormError('');
    setNotice('');
    try {
      await api.deleteJob(job.id);
      if (String(editingId) === String(job.id)) {
        setEditingId(null);
        setForm(blankJob);
      }
      setNotice(`${job.title} was deleted.`);
      await onRefresh();
    } catch (deleteError) {
      setFormError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-content">
      <header className="page-title-row"><div><p className="eyebrow">HIRING</p><h1>Job openings</h1><p className="page-subtitle">Create and maintain the roles you’re hiring for.</p></div><span className="count-pill large-count">{jobs.length} open roles</span></header>
      {notice && <div className="alert success" role="status">{notice}</div>}
      {error && <div className="alert error" role="alert">{error}<button className="retry-button" onClick={onRefresh}>Try again</button></div>}
      <section className="panel page-form-panel"><div className="panel-heading"><div><span className="section-icon icon-blue">▤</span><div><h3>{editingId ? 'Edit job opening' : 'Add a job opening'}</h3><p>Describe the role and its key requirements.</p></div></div>{editingId && <button type="button" className="button button-quiet" onClick={() => { setEditingId(null); setForm(blankJob); setFormError(''); }}>Cancel edit</button>}</div>
        <form className="record-form" onSubmit={saveJob}><label>Job title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required /></label><label>Description<textarea rows="3" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required /></label><div className="form-row"><label>Required skills <span className="hint">comma separated</span><input value={form.required_skills} onChange={(event) => setForm({ ...form, required_skills: event.target.value })} /></label><label>Minimum years<input type="number" min="0" step="1" value={form.min_years} onChange={(event) => setForm({ ...form, min_years: event.target.value })} /></label></div>{formError && <p className="form-inline-error" role="alert">{formError}</p>}<button className="button button-primary form-submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : '+ Add job'}</button></form>
      </section>
      <section className="panel page-list-panel"><div className="panel-heading"><div><div><h3>Open roles</h3><p>Requirements used during candidate matching.</p></div></div><span className="count-pill">{jobs.length}</span></div>
        {loading && <p className="loading-line"><span className="spinner" /> Loading jobs…</p>}
        {!loading && !error && !jobs.length && <p className="empty-state">No jobs yet. Add the first role above.</p>}
        <div className="record-grid">{jobs.map((job) => <article className="record-card" key={job.id}><div className="record-top"><div><h4>{job.title}</h4><p className="record-sub">{job.min_years ?? 0}+ years experience</p></div><div className="record-actions"><button className="edit-button" onClick={() => editJob(job)} disabled={deletingId !== null}>Edit</button><button className="delete-button" onClick={() => deleteJob(job)} disabled={deletingId !== null} aria-label={`Delete ${job.title}`}>{deletingId === String(job.id) ? 'Deleting…' : 'Delete'}</button></div></div><p className="record-description">{job.description}</p><div className="chips">{job.required_skills?.length ? job.required_skills.map((skill) => <span className="chip" key={skill}>{skill}</span>) : <span className="muted">No required skills listed</span>}</div></article>)}</div>
      </section>
    </div>
  );
}

export default JobsPage;
