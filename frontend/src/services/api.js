import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const TOKEN_STORAGE_KEY = 'ig_tokens';

export function getStoredTokens() {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredTokens(tokens) {
  if (!tokens) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
  }
}

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 60000,
});

api.interceptors.request.use((config) => {
  const tokens = getStoredTokens();
  if (tokens?.access) {
    config.headers.Authorization = `Bearer ${tokens.access}`;
  }
  return config;
});

let isRefreshing = false;
let pendingQueue = [];

function processQueue(error, newAccess = null) {
  pendingQueue.forEach(({ resolve, reject }) => {
    if (error) reject(error);
    else resolve(newAccess);
  });
  pendingQueue = [];
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login/') &&
      !originalRequest.url?.includes('/auth/refresh/')
    ) {
      const tokens = getStoredTokens();
      if (!tokens?.refresh) {
        setStoredTokens(null);
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingQueue.push({
            resolve: (access) => {
              originalRequest.headers.Authorization = `Bearer ${access}`;
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const res = await axios.post(`${API_BASE_URL}/auth/refresh/`, {
          refresh: tokens.refresh,
        });
        const updated = {
          access: res.data.access,
          refresh: res.data.refresh || tokens.refresh,
        };
        setStoredTokens(updated);
        processQueue(null, updated.access);
        originalRequest.headers.Authorization = `Bearer ${updated.access}`;
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        setStoredTokens(null);
        window.dispatchEvent(new CustomEvent('ig:auth-expired'));
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }
    return Promise.reject(error);
  }
);

export const authApi = {
  login: (credentials) => api.post('/auth/login/', credentials),
  register: (payload) => api.post('/auth/register/', payload),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
  me: () => api.get('/auth/profile/'),
  updateMe: (payload) => api.patch('/auth/profile/', payload),
  changePassword: (payload) => api.post('/auth/change-password/', payload),
  forgotPassword: (email) => api.post('/auth/forgot-password/', { email }),
  resetPassword: (payload) => api.post('/auth/reset-password/', payload),
  history: () => api.get('/auth/history/'),
};

export const invoicesApi = {
  list: (params) => api.get('/invoices/', { params }),
  get: (id) => api.get(`/invoices/${id}/`),
  upload: (file, { deferProcess = false, onUploadProgress } = {}) => {
    const form = new FormData();
    form.append('file', file);
    if (deferProcess) form.append('defer_process', 'true');
    return api.post('/invoices/upload/', form, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
  },
  extractStage: (id) => api.post(`/invoices/${id}/extract/`),
  reExtract: (id) => api.post(`/invoices/${id}/re-extract/`),
  validateStage: (id) => api.post(`/invoices/${id}/validate/`),
  update: (id, payload) => api.patch(`/invoices/${id}/`, payload),
  reviewAction: (id, payload) => api.post(`/invoices/${id}/review/`, payload),
  remove: (id) => api.delete(`/invoices/${id}/`),
  downloadBlob: (id, inline = false) =>
    api.get(`/invoices/${id}/download/`, {
      params: inline ? { inline: 1 } : undefined,
      responseType: 'blob',
    }),
  fetchPagePreviewBlob: (id, pageNumber = 1) =>
    api.get(`/invoices/${id}/pages/${pageNumber}/`, {
      responseType: 'blob',
    }),
  generateDemoSamples: () => api.post('/invoices/demo-samples/'),
  clearDemoSamples: () => api.delete('/invoices/demo-samples/'),
};

export const vendorsApi = {
  list: (params) => api.get('/vendors/', { params }),
  get: (id) => api.get(`/vendors/${id}/`),
  create: (payload) => api.post('/vendors/', payload),
  update: (id, payload) => api.patch(`/vendors/${id}/`, payload),
  remove: (id) => api.delete(`/vendors/${id}/`),
  invoices: (id) => api.get(`/vendors/${id}/invoices/`),
};

export const validationApi = {
  listExceptions: (params) => api.get('/validation/exceptions/', { params }),
  resolveException: (id, resolution_note) =>
    api.post(`/validation/exceptions/${id}/resolve/`, { resolution_note }),
  getConfig: () => api.get('/validation/config/'),
  updateConfig: (payload) => api.patch('/validation/config/', payload),
};

export const analyticsApi = {
  dashboard: () => api.get('/analytics/dashboard/'),
  overview: () => api.get('/analytics/overview/'),
  exportBlob: (format = 'csv') =>
    api.get('/analytics/export/', { params: { export_format: format }, responseType: 'blob' }),
};

export const auditApi = {
  list: (params) => api.get('/audit/', { params }),
};

export const notificationsApi = {
  list: (params) => api.get('/notifications/', { params }),
  markRead: (id) => api.post(`/notifications/${id}/read/`),
  markAllRead: () => api.post('/notifications/read-all/'),
};

export const adminUsersApi = {
  list: () => api.get('/auth/users/'),
  updateRole: (id, payload) => api.patch(`/auth/users/${id}/`, payload),
};

export const riskApi = {
  list: (params) => api.get('/risk/', { params }),
  evaluate: (invoiceId) => api.post(`/risk/evaluate/${invoiceId}/`),
};

export const procurementApi = {
  listPOs: (params) => api.get('/procurement/purchase-orders/', { params }),
  createPO: (payload) => api.post('/procurement/purchase-orders/', payload),
  listGRNs: (params) => api.get('/procurement/goods-receipts/', { params }),
  createGRN: (payload) => api.post('/procurement/goods-receipts/', payload),
  listMatches: (params) => api.get('/procurement/matches/', { params }),
  runMatch: (invoiceId, purchaseOrderId = null) =>
    api.post(`/procurement/matches/run/${invoiceId}/`, purchaseOrderId ? { purchase_order_id: purchaseOrderId } : {}),
};

export const approvalsApi = {
  listRules: () => api.get('/approvals/rules/'),
  createRule: (payload) => api.post('/approvals/rules/', payload),
  listWorkflows: (params) => api.get('/approvals/workflows/', { params }),
  act: (workflowId, payload) => api.post(`/approvals/workflows/${workflowId}/action/`, payload),
};

export default api;
