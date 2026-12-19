const API_BASE = '/api';

export function getToken() {
  return localStorage.getItem('pes_token') || '';
}

export function setToken(token) {
  if (token) {
    localStorage.setItem('pes_token', token);
  } else {
    localStorage.removeItem('pes_token');
  }
}

export async function apiFetch(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export function getMaterialDownloadUrl(id, inline = false) {
  const token = encodeURIComponent(getToken());
  return `${API_BASE}/materials/${id}/download?token=${token}${inline ? '&inline=true' : ''}`;
}
