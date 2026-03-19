import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || '/api';

const api = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

// ── Request Interceptor: attach JWT ────────────────────────────────────────
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('aria_token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    if (typeof FormData !== 'undefined' && config.data instanceof FormData) {
      delete config.headers['Content-Type'];
    }
    return config;
  },
  (err) => Promise.reject(err)
);

// ── Response Interceptor: handle 401 ──────────────────────────────────────
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err.response?.status;
    const message = err.response?.data?.error || '';
    const requestUrl = err.config?.url || '';
    const authErrorMessages = [
      'No token provided. Authorization denied.',
      'Token expired. Please log in again.',
      'Invalid token.',
      'User not found or deactivated.',
    ];

    const shouldLogout =
      status === 401 &&
      (
        requestUrl.startsWith('/auth/me') ||
        authErrorMessages.includes(message)
      );

    if (shouldLogout) {
      localStorage.removeItem('aria_token');
      localStorage.removeItem('aria_user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ───────────────────────────────────────────────────────────────────────────
//  Auth
// ───────────────────────────────────────────────────────────────────────────
export const authAPI = {
  register:           (data) => api.post('/auth/register', data),
  login:              (data) => api.post('/auth/login', data),
  getMe:              ()     => api.get('/auth/me'),
  updatePreferences:  (data) => api.put('/auth/preferences', data),
};

// ───────────────────────────────────────────────────────────────────────────
//  Chat
// ───────────────────────────────────────────────────────────────────────────
export const chatAPI = {
  sendMessage:        (data) => api.post('/chat/message', data),
  getConversations:   (params) => api.get('/chat/conversations', { params }),
  getConversation:    (id)   => api.get(`/chat/conversations/${id}`),
  archiveConversation:(id)   => api.delete(`/chat/conversations/${id}`),
  summarize:          (id)   => api.post(`/chat/conversations/${id}/summarize`),

  // SSE streaming — returns an EventSource-like fetch
  streamMessage: async (data, onDelta, onMeta, onDone, onError) => {
    const token = localStorage.getItem('aria_token');
    const response = await fetch(`${API_URL}/chat/stream`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.error || 'Stream failed');
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep incomplete line

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.type === 'delta' && onDelta) onDelta(parsed.content);
            if (parsed.type === 'meta' && onMeta) onMeta(parsed);
            if (parsed.type === 'done' && onDone) onDone();
            if (parsed.type === 'error' && onError) onError(new Error(parsed.message));
          } catch { /* ignore parse errors on incomplete chunks */ }
        }
      }
    }
  },
};

// ───────────────────────────────────────────────────────────────────────────
//  Voice
// ───────────────────────────────────────────────────────────────────────────
export const voiceAPI = {
  transcribe: (audioBlob) => {
    const form = new FormData();
    form.append('audio', audioBlob, 'recording.webm');
    return api.post('/voice/transcribe', form, {
      timeout: 60000,
    });
  },
  synthesize: (data) => api.post('/voice/synthesize', data),
};

// ───────────────────────────────────────────────────────────────────────────
//  Dashboard
// ───────────────────────────────────────────────────────────────────────────
export const dashboardAPI = {
  getOverview:      ()       => api.get('/dashboard/overview'),
  getEmotionHistory:(params) => api.get('/dashboard/emotions', { params }),
};

// ───────────────────────────────────────────────────────────────────────────
//  Memory
// ───────────────────────────────────────────────────────────────────────────
export const memoryAPI = {
  getMemories:   (params) => api.get('/memory', { params }),
  searchMemories:(data)   => api.post('/memory/search', data),
  createMemory:  (data)   => api.post('/memory', data),
  deleteMemory:  (id)     => api.delete(`/memory/${id}`),
};

export default api;
