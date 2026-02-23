import axios from 'axios';

const api = axios.create({
    baseURL: '/api',
    timeout: 30000,
    headers: { 'Content-Type': 'application/json' },
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle 401 errors
api.interceptors.response.use(
    (res) => res,
    (err) => {
        if (err.response?.status === 401) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.location.href = '/login';
        }
        return Promise.reject(err);
    }
);

export default api;

// ── Auth ──
export const authAPI = {
    login: (data) => api.post('/auth/login', data),
    register: (data) => api.post('/auth/register', data),
    me: () => api.get('/auth/me'),
    updateSettings: (data) => api.put('/auth/settings', data),
};

// ── Agents ──
export const agentsAPI = {
    list: () => api.get('/agents'),
    templates: () => api.get('/agents/templates'),
    create: (data) => api.post('/agents', data),
    update: (id, data) => api.put(`/agents/${id}`, data),
    delete: (id) => api.delete(`/agents/${id}`),
    generate: (data) => api.post('/agents/generate', data),
};

// ── Chats ──
export const chatsAPI = {
    list: () => api.get('/chats'),
    create: (data) => api.post('/chats', data),
    get: (id) => api.get(`/chats/${id}`),
    update: (id, data) => api.put(`/chats/${id}`, data),
    delete: (id) => api.delete(`/chats/${id}`),
    interrupt: (id) => api.post(`/chats/${id}/interrupt`),
    share: (id, data) => api.post(`/chats/${id}/share`, data),
};

// ── Share ──
export const shareAPI = {
    get: (token) => api.get(`/share/${token}`),
};

// ── Sync ──
export const syncAPI = {
    exportData: () => api.post('/sync/export', {}, { responseType: 'blob' }),
    importData: (file) => {
        const form = new FormData();
        form.append('file', file);
        return api.post('/sync/import', form, {
            headers: { 'Content-Type': 'multipart/form-data' },
        });
    },
    webdavPush: () => api.post('/sync/webdav/push'),
    webdavPull: () => api.post('/sync/webdav/pull'),
    webdavStatus: () => api.get('/sync/webdav/status'),
};

// ── LLM ──
export const llmAPI = {
    test: (data) => api.post('/llm/test', data),
    models: (data) => api.post('/llm/models', data),
};

// ── Logs ──
export const logsAPI = {
    fetch: (params) => api.get('/logs', { params }),
};

// ── WebSocket ──
export function createChatWebSocket(chatId) {
    const token = localStorage.getItem('token');
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = window.location.host;
    return new WebSocket(`${protocol}//${host}/api/chats/${chatId}/ws?token=${token}`);
}

