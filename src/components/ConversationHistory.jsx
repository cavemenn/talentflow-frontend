import React, { useEffect, useState } from 'react';
import { api } from '../api.js';

function conversationLabel(conversation) {
  const firstMessage = (conversation.messages || []).find((message) => message.role === 'user');
  const text = typeof firstMessage?.content === 'string' ? firstMessage.content.trim() : '';
  return text ? (text.length > 52 ? `${text.slice(0, 52)}…` : text) : 'New conversation';
}

function ConversationHistory({ activeId, onSelect, refreshKey }) {
  const [conversations, setConversations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  async function loadConversations() {
    setLoading(true);
    setError('');
    try {
      const rows = await api.getConversations();
      setConversations([...rows].sort((left, right) => Number(right.id) - Number(left.id)));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadConversations(); }, [refreshKey]);

  async function deleteConversation(conversation) {
    if (!window.confirm(`Delete this conversation? Its saved messages will be removed.`)) return;
    setDeletingId(String(conversation.id));
    setError('');
    setNotice('');
    try {
      await api.deleteConversation(conversation.id);
      if (String(activeId) === String(conversation.id)) onSelect(null);
      setNotice('Conversation deleted.');
      await loadConversations();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="panel conversation-history" aria-labelledby="conversation-history-title">
      <div className="panel-heading history-heading">
        <div><span className="section-icon icon-purple">◷</span><div><h3 id="conversation-history-title">Conversation history</h3><p>Open a previous assistant chat.</p></div></div>
        <span className="count-pill">{conversations.length}</span>
      </div>
      {loading && <p className="history-message"><span className="spinner" /> Loading conversations…</p>}
      {notice && <p className="history-notice" role="status">{notice}</p>}
      {error && <div className="history-error" role="alert">Could not load conversations. <button className="text-button" onClick={loadConversations}>Try again</button><span>{error}</span></div>}
      {!loading && !error && !conversations.length && <p className="history-empty">Your saved chats will appear here.</p>}
      {!loading && !error && conversations.length > 0 && <div className="conversation-list">
        {conversations.map((conversation) => <div
          className={`conversation-item${String(conversation.id) === String(activeId) ? ' active' : ''}`}
          key={conversation.id}
        >
          <button
            type="button"
            className="conversation-select"
            onClick={() => onSelect(String(conversation.id))}
            disabled={deletingId !== null}
            aria-pressed={String(conversation.id) === String(activeId)}
          >
            <span className="conversation-item-icon" aria-hidden="true">◌</span>
            <span className="conversation-item-copy"><strong>{conversationLabel(conversation)}</strong><small>{conversation.created_at ? new Date(conversation.created_at).toLocaleDateString() : 'Saved chat'}</small></span>
          </button>
          <button type="button" className="delete-button conversation-delete" onClick={() => deleteConversation(conversation)} disabled={deletingId !== null} aria-label={`Delete conversation: ${conversationLabel(conversation)}`} title="Delete conversation">{deletingId === String(conversation.id) ? '…' : '×'}</button>
        </div>)}
      </div>}
    </section>
  );
}

export default ConversationHistory;
