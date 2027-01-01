import React, { useMemo, useState } from 'react';
import { api } from '../api.js';
import { displaySkills, skillList } from '../utils.js';

const blankRecommendation = { candidateId: '', jobId: '', skill_match_score: '0', matched_skills: '', missing_skills: '', relevant_experience: '', recommendation_reason: '', customized_outreach_message: '' };

function RecommendationsPage({ recommendations, candidates, jobs, pendingApprovals, loading, error, onRefresh }) {
  const [form, setForm] = useState(blankRecommendation);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [workingId, setWorkingId] = useState(null);
  const [formError, setFormError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [notice, setNotice] = useState('');
  const candidateNames = useMemo(() => new Map(candidates.map((candidate) => [String(candidate.id), candidate.name])), [candidates]);
  const jobNames = useMemo(() => new Map(jobs.map((job) => [String(job.id), job.title])), [jobs]);
  const pendingOutreachIds = new Set(pendingApprovals.filter((action) => action.action_type === 'outreach_approval').map((action) => String(action.target_id)));

  async function saveRecommendation(event) {
    event.preventDefault();
    setFormError('');
    setErrorMessage('');
    setNotice('');
    const score = Number(form.skill_match_score);
    if (!form.candidateId || !form.jobId) return setFormError('Choose a candidate and a job.');
    if (!Number.isInteger(score) || score < 0 || score > 100) return setFormError('Score must be a whole number from 0 to 100.');
    setSaving(true);
    try {
      await api.createRecommendation({
        candidate_id: Number(form.candidateId), job_id: Number(form.jobId), skill_match_score: score,
        matched_skills: skillList(form.matched_skills), missing_skills: skillList(form.missing_skills),
        relevant_experience: form.relevant_experience.trim(), recommendation_reason: form.recommendation_reason.trim(),
        customized_outreach_message: form.customized_outreach_message.trim(),
      });
      setForm(blankRecommendation);
      setNotice('Manual recommendation saved.');
      await onRefresh();
    } catch (saveError) {
      setFormError(saveError.message);
    } finally {
      setSaving(false);
    }
  }

  async function requestOutreach(recommendation) {
    setWorkingId(String(recommendation.id));
    setErrorMessage('');
    setNotice('');
    try {
      const result = await api.requestOutreachApproval(recommendation.id);
      setNotice(result.message || 'Outreach approval requested.');
      await onRefresh();
    } catch (requestError) {
      setErrorMessage(requestError.message);
    } finally {
      setWorkingId(null);
    }
  }

  async function deleteRecommendation(recommendation) {
    const candidateName = candidateNames.get(String(recommendation.candidate_id)) || `Candidate #${recommendation.candidate_id}`;
    const jobTitle = jobNames.get(String(recommendation.job_id)) || `Job #${recommendation.job_id}`;
    if (!window.confirm(`Delete the recommendation for ${candidateName} and ${jobTitle}? Any pending outreach approval will also be removed.`)) return;
    setDeletingId(String(recommendation.id));
    setErrorMessage('');
    setNotice('');
    try {
      await api.deleteRecommendation(recommendation.id);
      setNotice('Recommendation deleted.');
      await onRefresh();
    } catch (deleteError) {
      setErrorMessage(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="page-content">
      <header className="page-title-row"><div><p className="eyebrow">MATCH QUALITY</p><h1>Recommendations</h1><p className="page-subtitle">Review saved AI evaluations and recruiter-entered recommendations.</p></div><span className="count-pill large-count">{recommendations.length} saved</span></header>
      {notice && <div className="alert success" role="status">{notice}</div>}
      {errorMessage && <div className="alert error" role="alert">{errorMessage}</div>}
      {error && <div className="alert error" role="alert">Could not load recommendations: {error}<button className="retry-button" onClick={onRefresh}>Try again</button></div>}
      <section className="panel page-form-panel"><div className="panel-heading"><div><span className="section-icon icon-purple">✦</span><div><h3>Add a manual recommendation</h3><p>Enter a recruiter assessment for a candidate and role.</p></div></div></div>
        <form className="record-form" onSubmit={saveRecommendation}>
          <div className="form-row"><label>Candidate<select value={form.candidateId} onChange={(event) => setForm({ ...form, candidateId: event.target.value })}><option value="">Choose a candidate</option>{candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}</select></label><label>Job opening<select value={form.jobId} onChange={(event) => setForm({ ...form, jobId: event.target.value })}><option value="">Choose a job</option>{jobs.map((job) => <option key={job.id} value={job.id}>{job.title}</option>)}</select></label></div>
          <label>Skill match score (0–100)<input type="number" min="0" max="100" step="1" value={form.skill_match_score} onChange={(event) => setForm({ ...form, skill_match_score: event.target.value })} /></label>
          <div className="form-row"><label>Matched skills <span className="hint">comma separated</span><input value={form.matched_skills} onChange={(event) => setForm({ ...form, matched_skills: event.target.value })} /></label><label>Missing skills <span className="hint">comma separated</span><input value={form.missing_skills} onChange={(event) => setForm({ ...form, missing_skills: event.target.value })} /></label></div>
          <label>Relevant experience<textarea rows="2" value={form.relevant_experience} onChange={(event) => setForm({ ...form, relevant_experience: event.target.value })} /></label><label>Recommendation reason<textarea rows="2" value={form.recommendation_reason} onChange={(event) => setForm({ ...form, recommendation_reason: event.target.value })} /></label><label>Outreach message<textarea rows="3" value={form.customized_outreach_message} onChange={(event) => setForm({ ...form, customized_outreach_message: event.target.value })} /></label>
          {formError && <p className="form-inline-error" role="alert">{formError}</p>}
          <button className="button button-primary form-submit" disabled={saving || !candidates.length || !jobs.length}>{saving ? 'Saving…' : 'Save recommendation'}</button>
        </form>
      </section>
      <section className="panel page-list-panel"><div className="panel-heading"><div><div><h3>Saved recommendations</h3><p>Outreach approval does not send a message.</p></div></div><span className="count-pill">{recommendations.length}</span></div>
        {loading && <p className="loading-line"><span className="spinner" /> Loading recommendations…</p>}
        {!loading && !error && !recommendations.length && <p className="empty-state">No saved recommendations yet.</p>}
        {!loading && recommendations.map((recommendation) => <article className="recommendation-card" key={recommendation.id}>
          <div className="recommendation-top"><div><h4>{candidateNames.get(String(recommendation.candidate_id)) || `Candidate #${recommendation.candidate_id}`}</h4><p className="record-sub">For {jobNames.get(String(recommendation.job_id)) || `Job #${recommendation.job_id}`}</p></div><div className="recommendation-badges"><span className="score-badge"><strong>{recommendation.skill_match_score}%</strong><span>skill match</span></span><span className={`approval-state ${recommendation.outreach_approved ? 'approved' : 'not-approved'}`}>{recommendation.outreach_approved ? 'Outreach approved' : 'Outreach not approved'}</span></div></div>
          <div className="recommendation-skills"><div><span className="evaluation-label">Matched skills</span><p>{displaySkills(recommendation.matched_skills)}</p></div><div><span className="evaluation-label">Missing skills</span><p>{displaySkills(recommendation.missing_skills)}</p></div></div>
          <div className="recommendation-detail"><span className="evaluation-label">Recommendation reason</span><p>{recommendation.recommendation_reason || 'No reason provided.'}</p></div><div className="recommendation-detail"><span className="evaluation-label">Relevant experience</span><p>{recommendation.relevant_experience || 'No experience details provided.'}</p></div><div className="recommendation-outreach"><span className="evaluation-label">Outreach message</span><p>{recommendation.customized_outreach_message || 'No outreach message.'}</p></div>
          <div className="recommendation-actions">{!recommendation.outreach_approved && <button className="button button-quiet" onClick={() => requestOutreach(recommendation)} disabled={workingId !== null || deletingId !== null || pendingOutreachIds.has(String(recommendation.id))}>{workingId === String(recommendation.id) ? 'Requesting…' : pendingOutreachIds.has(String(recommendation.id)) ? 'Approval requested' : 'Request outreach approval'}</button>}<button className="delete-button" onClick={() => deleteRecommendation(recommendation)} disabled={workingId !== null || deletingId !== null}>{deletingId === String(recommendation.id) ? 'Deleting…' : 'Delete recommendation'}</button></div>
        </article>)}
      </section>
    </div>
  );
}

export default RecommendationsPage;
