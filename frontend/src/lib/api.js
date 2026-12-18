// Always use same-origin /api in production so Vercel rewrites proxy requests and iOS Safari ITP
// never blocks third-party cookies—even if VITE_API_BASE_URL is set in Vercel env vars.
const rawDevBase = import.meta.env.VITE_API_BASE_URL;
const API_BASE = import.meta.env.PROD
  ? '/api'
  : rawDevBase && rawDevBase.startsWith('/')
  ? rawDevBase
  : '/api';

const DEFAULT_TIMEOUT_MS = 15000;
const DOWNLOAD_TIMEOUT_MS = 45000;

export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const controller = new AbortController();
  const externalSignal = options.signal;
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
    }
  }

  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...options,
      credentials: 'include',
      cache: 'no-store',
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError(
        'Request timed out. The server may be waking up—please wait a moment and try again.',
        408,
        'REQUEST_TIMEOUT',
        null
      );
    }
    throw new ApiError(
      'Unable to reach the server. Please check your internet connection and try again.',
      0,
      'NETWORK_ERROR',
      null
    );
  } finally {
    clearTimeout(timer);
  }
}

async function handleResponse(res) {
  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const data = await res.json();
    if (!res.ok) {
      throw new ApiError(
        data.message || 'Request failed. Please try again.',
        res.status,
        data.code || 'API_ERROR',
        data.details || null
      );
    }
    return data;
  }

  if (!res.ok) {
    throw new ApiError(
      `Server error (${res.status}). Please try again.`,
      res.status,
      'SERVER_ERROR',
      null
    );
  }
  return res;
}

export async function apiGet(path, options = {}) {
  const res = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: options.signal,
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );
  return handleResponse(res);
}

export async function apiPost(path, body, options = {}) {
  const res = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: options.signal,
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );
  return handleResponse(res);
}

export async function apiPut(path, body, options = {}) {
  const res = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: options.signal,
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );
  return handleResponse(res);
}

export async function apiPatch(path, body, options = {}) {
  const res = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body ?? {}),
      signal: options.signal,
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );
  return handleResponse(res);
}

export async function apiDelete(path, options = {}) {
  const res = await fetchWithTimeout(
    `${API_BASE}${path}`,
    {
      method: 'DELETE',
      signal: options.signal,
    },
    options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  );
  return handleResponse(res);
}

export async function apiDownload(path, fallbackFilename) {
  const res = await fetchWithTimeout(
    `${API_BASE}${path}`,
    { method: 'GET' },
    DOWNLOAD_TIMEOUT_MS
  );
  if (!res.ok) {
    let message = 'Failed to download file.';
    try {
      const err = await res.json();
      message = err.message || message;
    } catch {
      // ignore non-JSON error
    }
    throw new ApiError(message, res.status, 'DOWNLOAD_ERROR', null);
  }
  const blob = await res.blob();
  const disposition = res.headers.get('content-disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const filename = match ? match[1] : fallbackFilename;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    a.remove();
    URL.revokeObjectURL(url);
  }, 1500);
}
