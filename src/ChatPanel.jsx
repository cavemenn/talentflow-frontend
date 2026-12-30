import React, { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const CONVERSATION_KEY = 'talentflow-conversation-id';

function parseToolResult(message) {
  if (message.role !== 'tool') return null;
  try {
    return JSON.parse(message.content);
  } catch {
    return null;
  }
}

function isEvaluation(value) {
  return value && !value.error && Array.isArray(value.matched_skills) && Array.isArray(value.missing_skills);
}

function toolCards(toolName, result) {
  if (['list_candidates', 'find_candidates'].includes(toolName) && Array.isArray(result)) {
    return { candidates: result };
  }
  if (['list_jobs', 'find_jobs'].includes(toolName) && Array.isArray(result)) {
    return { jobs: result };
  }
  if (toolName === 'evaluate_named_pair' && result?.needs_selection) {
    return { candidates: result.candidates || [], jobs: result.jobs || [] };
  }
  if (toolName === 'evaluate_named_pair' && isEvaluation(result)) {
    return { evaluations: [result] };
  }
  if (toolName === 'start_evaluation' && isEvaluation(result)) {
    return { evaluations: [result] };
  }
  if (toolName === 'evaluate_all_matches' && result) {
    return {
      evaluations: Array.isArray(result.evaluations) ? result.evaluations.filter(isEvaluation) : [],
      failures: Array.isArray(result.failures) ? result.failures : [],
    };
  }
  return null;
}

function assistantSummary(toolName, result, originalText) {
  if (['list_candidates', 'find_candidates'].includes(toolName) && Array.isArray(result)) {
    if (result.length === 0) return 'I couldn’t find any matching candidates.';
    return toolName === 'list_candidates' ? 'Here are the candidates currently in the system:' : 'Here are the matching candidates:';
  }
  if (['list_jobs', 'find_jobs'].includes(toolName) && Array.isArray(result)) {
    if (result.length === 0) return 'I couldn’t find any matching jobs.';
    return toolName === 'list_jobs' ? 'Here are the available jobs:' : 'Here are the matching jobs:';
  }
  if (toolName === 'evaluate_named_pair' && isEvaluation(result)) {
    return 'Here is the evaluation for this candidate and job:';
  }
  if (toolName === 'start_evaluation' && isEvaluation(result)) {
    return 'Here is the evaluation for this candidate and job:';
  }
  if (toolName === 'evaluate_all_matches' && result) {
    if (!result.evaluations?.length && result.failures?.length) return 'I couldn’t complete the candidate and job comparisons.';
    return `I evaluated ${result.candidate_count} candidates against ${result.job_count} jobs. Results are below.`;
  }
  if (toolName === 'evaluate_named_pair' && result?.needs_selection) {
    return originalText;
  }
  return originalText;
}

function chatItems(messages) {
  return messages.flatMap((message, index) => {
    if (message.role === 'user' && typeof message.content === 'string') {
      return [{ role: 'user', content: message.content }];
    }
    if (message.role !== 'assistant' || typeof message.content !== 'string' || !message.content.trim()) return [];

    const toolMessage = messages[index - 1];
    const result = toolMessage?.role === 'tool' ? parseToolResult(toolMessage) : null;
    const toolName = toolMessage?.role === 'tool' ? toolMessage.name : null;
    return [{
      role: 'assistant',
      content: assistantSummary(toolName, result, message.content),
      cards: toolCards(toolName, result),
    }];
  });
}

function formatSkills(skills) {
  return skills.length ? skills.join(', ') : 'None listed';
}

function EvaluationCard({ evaluation, candidateName, jobTitle }) {
  return (
    <article className="evaluation-card">
      <div className="evaluation-heading">
        <div>
          <p className="eyebrow">CANDIDATE EVALUATION</p>
          <h4>{candidateName} <span>for</span> {jobTitle}</h4>
        </div>
        <div className="score-badge"><strong>{evaluation.skill_match_score}%</strong><span>skill match</span></div>
      </div>
      <div className="evaluation-skills">
        <div><span className="evaluation-label">Matched skills</span><p>{formatSkills(evaluation.matched_skills)}</p></div>
        <div><span className="evaluation-label">Missing skills</span><p>{formatSkills(evaluation.missing_skills)}</p></div>
      </div>
      <div className="evaluation-detail"><span className="evaluation-label">Relevant experience</span><p>{evaluation.relevant_experience || 'No relevant experience details provided.'}</p></div>
      <div className="evaluation-detail"><span className="evaluation-label">Recommendation reason</span><p>{evaluation.recommendation_reason || 'No reason provided.'}</p></div>
      <div className="outreach-box"><span className="evaluation-label">Suggested outreach</span><p>{evaluation.customized_outreach_message || 'No outreach message provided.'}</p></div>
    </article>
  );
}

function CandidateResultCard({ candidate }) {
  return (
    <article className="record-card result-record-card">
      <div className="record-top"><div><h4>{candidate.name}</h4><p className="record-sub">{candidate.email || 'No email listed'}</p></div><span className="record-sub">{candidate.years_experience ?? 0} years</span></div>
      <p className="result-skills">{Array.isArray(candidate.skills) && candidate.skills.length ? candidate.skills.join(', ') : 'No skills listed'}</p>
      {candidate.qualifications && <p className="result-detail">{candidate.qualifications}</p>}
    </article>
  );
}

function JobResultCard({ job }) {
  return (
    <article className="record-card result-record-card">
      <div className="record-top"><div><h4>{job.title}</h4><p className="record-sub">Minimum {job.min_years ?? 0} years experience</p></div></div>
      {job.description && <p className="result-detail">{job.description}</p>}
      <p className="result-skills">{Array.isArray(job.required_skills) && job.required_skills.length ? job.required_skills.join(', ') : 'No required skills listed'}</p>
    </article>
  );
}

function MessageCards({ cards, candidateNames, jobNames }) {
  if (!cards) return null;
  return (
    <div className="message-cards">
      {(cards.candidates || cards.jobs) && <div className="tool-record-results">
        {cards.candidates && <div className="result-group"><div className="list-heading"><strong>Candidates</strong><span>{cards.candidates.length} found</span></div>
          {cards.candidates.length
            ? cards.candidates.map((candidate) => <CandidateResultCard key={candidate.id} candidate={candidate} />)
            : <p className="empty-state">No matching candidates found.</p>}
        </div>}
        {cards.jobs && <div className="result-group"><div className="list-heading"><strong>Jobs</strong><span>{cards.jobs.length} found</span></div>
          {cards.jobs.length
            ? cards.jobs.map((job) => <JobResultCard key={job.id} job={job} />)
            : <p className="empty-state">No matching jobs found.</p>}
        </div>}
      </div>}

      {cards.evaluations?.length > 0 && <div className="evaluation-list"><div className="list-heading"><strong>Evaluation results</strong><span>{cards.evaluations.length} pairs evaluated</span></div>
        {cards.evaluations.map((evaluation, index) => <EvaluationCard
          key={`${evaluation.candidate_id}-${evaluation.job_id}-${index}`}
          evaluation={evaluation}
          candidateName={candidateNames.get(String(evaluation.candidate_id)) || `Candidate #${evaluation.candidate_id}`}
          jobTitle={jobNames.get(String(evaluation.job_id)) || `Job #${evaluation.job_id}`}
        />)}
      </div>}

      {cards.failures?.length > 0 && <div className="bulk-failures" role="status"><strong>Some evaluations could not run</strong>
        {cards.failures.map((failure, index) => <p key={`${failure.candidate_id}-${failure.job_id}-${index}`}>
          {candidateNames.get(String(failure.candidate_id)) || `Candidate #${failure.candidate_id}`} · {jobNames.get(String(failure.job_id)) || `Job #${failure.job_id}`}: {failure.error}
        </p>)}
      </div>}
    </div>
  );
}

function ChatPanel({ candidates, jobs, onChatReply }) {
  const [conversationId, setConversationId] = useState(() => localStorage.getItem(CONVERSATION_KEY));
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [thinking, setThinking] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');

  const candidateNames = useMemo(() => new Map(candidates.map((candidate) => [String(candidate.id), candidate.name])), [candidates]);
  const jobNames = useMemo(() => new Map(jobs.map((job) => [String(job.id), job.title])), [jobs]);
  const items = chatItems(messages);

  async function loadConversation(id) {
    setHistoryLoading(true);
    try {
      const conversation = await api.getConversation(id);
      setMessages(Array.isArray(conversation.messages) ? conversation.messages : []);
      setError('');
    } catch (requestError) {
      setError(`Could not load this conversation: ${requestError.message}`);
    } finally {
      setHistoryLoading(false);
    }
  }

  useEffect(() => {
    if (conversationId) loadConversation(conversationId);
  }, [conversationId]);

  function startNewChat() {
    localStorage.removeItem(CONVERSATION_KEY);
    setConversationId(null);
    setMessages([]);
    setMessage('');
    setError('');
  }

  async function sendMessage(event) {
    event.preventDefault();
    const typedMessage = message.trim();
    if (!typedMessage || thinking) return;

    setThinking(true);
    setError('');
    try {
      const result = await api.sendChat(conversationId, typedMessage);
      if (result.conversationId) {
        const id = String(result.conversationId);
        localStorage.setItem(CONVERSATION_KEY, id);
        setConversationId(id);
        try {
          const conversation = await api.getConversation(id);
          setMessages(Array.isArray(conversation.messages) ? conversation.messages : []);
        } catch (historyError) {
          setError(`Your message was sent, but chat history could not be loaded: ${historyError.message}`);
        }
      }

      if (result.error) {
        setError(result.reply || 'The assistant could not complete that message. Please try again.');
      } else {
        setMessage('');
      }
    } catch (requestError) {
      setError(requestError.message || 'The message could not be sent. Please try again.');
    } finally {
      setThinking(false);
      if (onChatReply) await onChatReply();
    }
  }

  return (
    <section className="panel chat-panel" aria-labelledby="chat-title">
      <div className="panel-heading chat-heading">
        <div><span className="section-icon icon-blue">✦</span><div><h3 id="chat-title">TalentFlow assistant</h3><p>Ask about candidates, jobs, or request an evaluation.</p></div></div>
        <button className="button button-quiet new-chat-button" onClick={startNewChat} disabled={thinking}>＋ New chat</button>
      </div>

      <div className="chat-window" aria-live="polite">
        {historyLoading && <div className="chat-status"><span className="spinner" /> Loading conversation…</div>}
        {!historyLoading && !items.length && <div className="chat-empty"><span className="chat-empty-icon">✦</span><strong>How can I help?</strong><p>Ask me to find candidates, review a profile, or evaluate a candidate for a role.</p></div>}
        {items.map((item, index) => <div className={`chat-message ${item.role}`} key={`${item.role}-${index}`}>
          <span className="message-avatar" aria-hidden="true">{item.role === 'user' ? 'U' : 'TF'}</span>
          <div className="message-content"><span className="message-author">{item.role === 'user' ? 'You' : 'TalentFlow'}</span><p>{item.content}</p>
            {item.role === 'assistant' && <MessageCards cards={item.cards} candidateNames={candidateNames} jobNames={jobNames} />}
          </div>
        </div>)}
        {thinking && <div className="chat-thinking"><span className="message-avatar assistant-avatar">TF</span><div><span className="message-author">TalentFlow</span><p>Thinking...</p></div></div>}
      </div>

      {error && <div className="chat-error" role="alert">{error}</div>}
      <form className="chat-compose" onSubmit={sendMessage}>
        <label className="sr-only" htmlFor="chat-message">Message the TalentFlow assistant</label>
        <textarea id="chat-message" value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Message TalentFlow…" rows="2" disabled={thinking} onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form.requestSubmit();
          }
        }} />
        <button className="button button-primary send-button" type="submit" disabled={thinking || !message.trim()}>{thinking ? 'Thinking…' : 'Send'} <span aria-hidden="true">↑</span></button>
      </form>
      <p className="chat-hint">Enter to send · Shift + Enter for a new line</p>
    </section>
  );
}

export default ChatPanel;
