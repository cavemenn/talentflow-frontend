const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...options.headers,
      },
    });
  } catch {
    throw new Error('Could not reach the server. Check that the backend is running and try again.');
  }

  if (!response.ok) {
    let message = `Request failed (${response.status}).`;
    try {
      const body = await response.json();
      if (typeof body.reply === 'string' && body.reply.trim()) message = body.reply;
      else if (typeof body.error === 'string' && body.error.trim()) message = body.error;
    } catch {
      // Keep the status message when the server did not return JSON.
    }
    throw new Error(message);
  }

  if (response.status === 204) return null;
  return response.json();
}

function sendJson(method, data) {
  return { method, body: JSON.stringify(data) };
}

export const api = {
  getJobs: () => request('/api/jobs'),
  createJob: (data) => request('/api/jobs', sendJson('POST', data)),
  updateJob: (id, data) => request(`/api/jobs/${id}`, sendJson('PUT', data)),
  deleteJob: (id) => request(`/api/jobs/${id}`, { method: 'DELETE' }),
  getCandidates: () => request('/api/candidates'),
  createCandidate: (data) => request('/api/candidates', sendJson('POST', data)),
  updateCandidate: (id, data) => request(`/api/candidates/${id}`, sendJson('PUT', data)),
  deleteCandidate: (id) => request(`/api/candidates/${id}`, { method: 'DELETE' }),
  getApplications: () => request('/api/applications'),
  createApplication: (candidateId, jobId) => request('/api/applications', sendJson('POST', {
    candidate_id: Number(candidateId),
    job_id: Number(jobId),
  })),
  deleteApplication: (id) => request(`/api/applications/${id}`, { method: 'DELETE' }),
  getConversation: (conversationId) => request(`/api/conversations/${conversationId}`),
  getConversations: () => request('/api/conversations'),
  deleteConversation: (id) => request(`/api/conversations/${id}`, { method: 'DELETE' }),
  getRecommendations: () => request('/api/recommendations'),
  createRecommendation: (data) => request('/api/recommendations', sendJson('POST', data)),
  deleteRecommendation: (id) => request(`/api/recommendations/${id}`, { method: 'DELETE' }),
  getApprovals: () => request('/approvals'),
  requestOutreachApproval: (recommendationId) => request('/approvals/outreach', sendJson('POST', {
    recommendation_id: Number(recommendationId),
  })),
  approveAction: (id) => request(`/approvals/${id}/approve`, { method: 'POST' }),
  declineAction: (id) => request(`/approvals/${id}/decline`, { method: 'POST' }),
  resolveApplicationReview: (id, status) => request(`/approvals/${id}/resolve`, sendJson('POST', { status })),
  sendChat: (conversationId, message) => request('/chat', sendJson('POST', conversationId
    ? { conversationId, message }
    : { message })),
};
