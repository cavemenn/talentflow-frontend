import React, { useState } from 'react';
import { api } from '../api.js';
import { displaySkills, skillList } from '../utils.js';

const blankCandidate = { name: '', email: '', skills: '', years_experience: '0', qualifications: '', experience: '', cv_text: '' };

function CandidatesPage({ candidates, loading, error, onRefresh }) {
  const [form, setForm] = useState(blankCandidate);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  function editCandidate(candidate) {
    setEditingId(candidate.id);
    setForm({
      name: candidate.name || '', email: candidate.email || '', skills: (candidate.skills || []).join(', '),
      years_experience: String(candidate.years_experience ?? 0), qualifications: candidate.qualifications || '',
      experience: candidate.experience || '', cv_text: candidate.cv_text || '',
    });
    setFormError('');
    setNotice('');
  }

  async function saveCandidate(event) {
    event.preventDefault();
    setFormError('');
    setNotice('');
    const payload = { ...form, name: form.name.trim(), email: form.email.trim(), skills: skillList(form.skills), years_experience: Number(form.years_experience) };
    if (!payload.name || !payload.email) return setFormError('Add a candidate name and email.');
    if (!/^\S+@\S+\.\S+$/.test(payload.email)) return setFormError('Enter a valid email address.');
    if (!Number.isInteger(payload.years_experience) || payload.years_experience < 0) return setFormError('Years of experience must be a whole number of 0 or more.');
    setSaving(true);
    try {
      if (editingId) await api.updateCandidate(editingId, payload);
      else await api.createCandidate(payload);
      setForm(blankCandidate);
      setEditingId(null);
      setNotice(editingId ? 'Candidate updated.' : 'Candidate added.');
      await onRefresh();
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteCandidate(candidate) {
    const confirmed = window.confirm(`Delete ${candidate.name}? Their applications, recommendations, and related pending approvals will also be removed.`);
    if (!confirmed) return;
    setDeletingId(String(candidate.id));
    setFormError('');
    setNotice('');
    try {
      await api.deleteCandidate(candidate.id);
      if (String(editingId) === String(candidate.id)) {
        setEditingId(null);
        setForm(blankCandidate);
      }
      setNotice(`${candidate.name} was deleted.`);
      await onRefresh();
    } catch (deleteError) {
      setFormError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-content">
      <header className="page-title-row"><div><p className="eyebrow">PEOPLE</p><h1>Candidates</h1><p className="page-subtitle">Add candidate profiles and keep their details current.</p></div><span className="count-pill large-count">{candidates.length} candidates</span></header>
      {notice && <div className="alert success" role="status">{notice}</div>}
      {error && <div className="alert error" role="alert">{error}<button className="retry-button" onClick={onRefresh}>Try again</button></div>}
      <section className="panel page-form-panel">
        <div className="panel-heading"><div><span className="section-icon icon-purple">♙</span><div><h3>{editingId ? 'Edit candidate' : 'Add a candidate'}</h3><p>Basic profile details help the assistant evaluate fit.</p></div></div>{editingId && <button type="button" className="button button-quiet" onClick={() => { setEditingId(null); setForm(blankCandidate); setFormError(''); }}>Cancel edit</button>}</div>
        <form className="record-form" onSubmit={saveCandidate}>
          <div className="form-row"><label>Full name<input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required /></label><label>Email address<input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} required /></label></div>
          <div className="form-row"><label>Skills <span className="hint">comma separated</span><input value={form.skills} onChange={(event) => setForm({ ...form, skills: event.target.value })} placeholder="React, SQL" /></label><label>Years experience<input type="number" min="0" step="1" value={form.years_experience} onChange={(event) => setForm({ ...form, years_experience: event.target.value })} /></label></div>
          <details className="optional-fields"><summary>Qualifications and experience details</summary><label>Qualifications<input value={form.qualifications} onChange={(event) => setForm({ ...form, qualifications: event.target.value })} /></label><label>Experience<textarea rows="2" value={form.experience} onChange={(event) => setForm({ ...form, experience: event.target.value })} /></label><label>CV text<textarea rows="2" value={form.cv_text} onChange={(event) => setForm({ ...form, cv_text: event.target.value })} /></label></details>
          {formError && <p className="form-inline-error" role="alert">{formError}</p>}
          <button className="button button-primary form-submit" disabled={saving}>{saving ? 'Saving…' : editingId ? 'Save changes' : '+ Add candidate'}</button>
        </form>
      </section>
      <section className="panel page-list-panel"><div className="panel-heading"><div><div><h3>Candidate directory</h3><p>Profiles available to your recruitment assistant.</p></div></div><span className="count-pill">{candidates.length}</span></div>
        {loading && <p className="loading-line"><span className="spinner" /> Loading candidates…</p>}
        {!loading && !error && !candidates.length && <p className="empty-state">No candidates yet. Add the first profile above.</p>}
        <div className="record-grid">{candidates.map((candidate) => <article className="record-card" key={candidate.id}><div className="record-top"><div className="candidate-identity"><span className="avatar">{candidate.name?.trim().charAt(0).toUpperCase() || '?'}</span><div><h4>{candidate.name}</h4><p className="record-sub">{candidate.email}</p></div></div><div className="record-actions"><button className="edit-button" onClick={() => editCandidate(candidate)} disabled={deletingId !== null}>Edit</button><button className="delete-button" onClick={() => deleteCandidate(candidate)} disabled={deletingId !== null} aria-label={`Delete ${candidate.name}`}>{deletingId === String(candidate.id) ? 'Deleting…' : 'Delete'}</button></div></div><div className="candidate-meta"><span>{candidate.years_experience ?? 0} years experience</span>{candidate.qualifications && <span>{candidate.qualifications}</span>}</div><p className="candidate-skills">{displaySkills(candidate.skills)}</p></article>)}</div>
      </section>
    </div>
  );
}

export default CandidatesPage;
