import { removeAuthData, deleteRefreshToken, getAuthData, getRefreshToken, saveRefreshToken, updateToken } from './authStorage';
import { jwtDecode } from 'jwt-decode';
const BASE_URL = "https://rapiconinfra.com/api/v1/auth";

let refreshPromise = null;  // shared in-flight refresh(only pne at a time)

const EXPIRY_BUFFER_SEC = 60; // Refresh 1 min before the token actually expires
const TIMEOUT_MS = 15000;

let sessionExpiredHandler = null; // Set by AuthContext

// ─── Session expiry → tells AuthContext to log out ───────────
export class SessionExpiredError extends Error {
  constructor(message = 'Session expired') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

// True only when the user must log in again (not for network errors)
export const isAuthFailure = (error) => error instanceof SessionExpiredError;

export const onSessionExpired = (handler) => {
  sessionExpiredHandler = handler;
  return () => {
    if (sessionExpiredHandler === handler) sessionExpiredHandler = null;
  };
};

export const clearSession = async () => {
  // Only auth data: keep FCM token and feature flags
  await removeAuthData();
  await deleteRefreshToken().catch(() => {});
};

const expireSession = async () => {
  await clearSession();
  sessionExpiredHandler?.(); // AuthContext switches to the welcome screen
};

// ─── Helpers ─────────────────────────────────────────────────
export const fetchWithTimeout = async (url, options = {}) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    return await fetch(url, { ...options, signal: options.signal ?? controller.signal });
  } finally {
    clearTimeout(timer);
  }
};

const isTokenExpired = (token) => {
  try {
    const { exp } = jwtDecode(token);
    return !exp || exp - EXPIRY_BUFFER_SEC < Date.now() / 1000;
  } catch {
    return true;
  }
};

// ─── Refresh (only one at a time) ────────────────────────────
const refreshAccessToken = () => {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) {
        await expireSession();
        throw new SessionExpiredError();
      }

      // Network errors / timeouts throw here and do NOT log the user out
      const response = await fetchWithTimeout(`${BASE_URL}/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });

      if ([400, 401, 403].includes(response.status)) {
        await expireSession();
        throw new SessionExpiredError('Refresh token expired');
      }
      if (!response.ok) {
        throw new Error(`Refresh failed: ${response.status}`); // server issue, keep session
      }

      const data = await response.json();
      await updateToken(data.accessToken);
      if (data.refreshToken) await saveRefreshToken(data.refreshToken);
      return data.accessToken;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

// Valid access token, refreshing first if it's about to expire
export const getValidToken = async () => {
  const authData = await getAuthData();
  if (!authData?.token) return null;
  if (!isTokenExpired(authData.token)) return authData.token;
  return refreshAccessToken();
};

// ─── Use this for every authenticated API call ───────────────
export const authorizedFetch = async (url, options = {}) => {
  const buildHeaders = async (token) => {
    const authData = await getAuthData();
    const isFormData = options.body instanceof FormData;
    return {
      ...(!isFormData && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(authData?.userId && { 'X-User-Id': String(authData.userId) }),
      ...options.headers,
    };
  };
  const token = await getValidToken(); // proactive refresh
  let response = await fetchWithTimeout(url, {
    ...options,
    headers: await buildHeaders(token),
  });

  // Server still says 401 (e.g. token revoked) → refresh once and retry
  if (response.status === 401 && token) {
    const newToken = await refreshAccessToken();
    response = await fetchWithTimeout(url, {
      ...options,
      headers: await buildHeaders(newToken),
    });
  }

  return response;
};

// ─── High-level: use this in screens ─────────────────────────
// Stringifies JSON bodies, parses JSON responses, throws on HTTP errors.
//   const orders = await apiRequest(`${API_URL}/orders`);
//   await apiRequest(`${API_URL}/cart`, { method: 'POST', body: { productId } });
export const apiRequest = async (url, options = {}) => {
  const body =
    options.body && !(options.body instanceof FormData)
      ? JSON.stringify(options.body)
      : options.body;

  const res = await authorizedFetch(url, { ...options, body });
  const data = await res.json().catch(() => null); // empty responses → null

  if (!res.ok) {
    const error = new Error(data?.message || `HTTP ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
};

// ─── For login / OTP / signup (no token yet) ─────────────────
export const publicRequest = async (url, options = {}) => {
  const res = await fetchWithTimeout(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => null);

  if (!res.ok) {
    const error = new Error(data?.message || `HTTP ${res.status}`);
    error.status = res.status;
    error.data = data;
    throw error;
  }
  return data;
};