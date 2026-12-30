import React, { useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

const CONVERSATION_KEY = 'talentflow-conversation-id';

function savedEvaluation(message) {
  if (message.role !== 'tool' || message.name !== 'start_evaluation') return null;
  try {
    const value = JSON.parse(message.content);
    if (value.error || !Array.isArray(value.matched_skills) || !Array.isArray(value.missing_skills)) return null;
    return value;
  } catch {
    return null;
  }
}

function visibleMessages(messages) {
  return messages.filter((message) =>
    (message.role === 'user' || message.role === 'assistant') &&
    typeof message.content === 'string' && message.content.trim(),
  );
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

function ChatPanel({ candidates, jobs }) {
  const [conversationId, setConversationId] = useState(() => localStorage.getItem(CONVERSATION_KEY));
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState('');
  const [thinking, setThinking] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [error, setError] = useState('');

  const candidateNames = useMemo(() => new Map(candidates.map((candidate) => [String(candidate.id), candidate.name])), [candidates]);
  const jobNames = useMemo(() => new Map(jobs.map((job) => [String(job.id), job.title])), [jobs]);
  const evaluations = messages.map(savedEvaluation).filter(Boolean);
  const chatMessages = visibleMessages(messages);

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
        {!historyLoading && !chatMessages.length && <div className="chat-empty"><span className="chat-empty-icon">✦</span><strong>How can I help?</strong><p>Ask me to find candidates, review a profile, or evaluate a candidate for a role.</p></div>}
        {chatMessages.map((item, index) => <div className={`chat-message ${item.role}`} key={`${item.role}-${index}`}>
          <span className="message-avatar" aria-hidden="true">{item.role === 'user' ? 'U' : 'TF'}</span>
          <div className="message-content"><span className="message-author">{item.role === 'user' ? 'You' : 'TalentFlow'}</span><p>{item.content}</p></div>
        </div>)}
        {thinking && <div className="chat-thinking"><span className="message-avatar assistant-avatar">TF</span><div><span className="message-author">TalentFlow</span><p>Thinking...</p></div></div>}
      </div>

      {evaluations.length > 0 && <div className="evaluation-list"><div className="list-heading"><strong>Evaluations</strong><span>{evaluations.length} saved in this conversation</span></div>
        {evaluations.map((evaluation, index) => <EvaluationCard
          key={`${evaluation.candidate_id}-${evaluation.job_id}-${index}`}
          evaluation={evaluation}
          candidateName={candidateNames.get(String(evaluation.candidate_id)) || `Candidate #${evaluation.candidate_id}`}
          jobTitle={jobNames.get(String(evaluation.job_id)) || `Job #${evaluation.job_id}`}
        />)}
      </div>}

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
