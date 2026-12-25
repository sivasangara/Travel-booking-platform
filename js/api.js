/**
 * Centralized Backend-Ready API Layer
 * Handles async/await Fetch calls, structured error codes (400/401/403/500/network),
 * timeout protection, auth token attachment, and clean separation from mock preview adapters.
 */
class ApiError extends Error {
  constructor(message, status = 0, code = 'UNKNOWN', details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildQueryString(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params || {}).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' || value === 'all') return;
    search.set(key, String(value));
  });
  return search.toString();
}

function getEndpoint(key, fallback) {
  const endpoints = (window.BV_CONFIG && window.BV_CONFIG.endpoints) || {};
  const value = endpoints[key];
  if (typeof value === 'function') return value;
  if (typeof value === 'string' && value.trim()) return value;
  return fallback;
}

function normalizeHeaders(baseHeaders = {}, extraHeaders = {}) {
  const merged = new Map();
  const addAll = (obj) => {
    Object.entries(obj || {}).forEach(([k, v]) => {
      if (v === undefined || v === null) return;
      merged.set(k.toLowerCase(), [k, String(v)]);
    });
  };
  addAll(baseHeaders);
  addAll(extraHeaders);
  return Object.fromEntries(merged.values());
}

window.BVApi = {
  ApiError,

  async request(path, options = {}) {
    if (!path || typeof path !== 'string') {
      throw new ApiError('Missing API request path.', 0, 'INVALID_PATH');
    }

    const config = window.BV_CONFIG || {};
    const baseUrl = (config.apiBaseUrl || '/api').replace(/\/+$/, '');
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const url = /^https?:\/\//i.test(path) ? path : `${baseUrl}${cleanPath}`;

    const controller = new AbortController();
    const timeoutMs = options.timeout || 12000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const token =
        options.token ||
        localStorage.getItem('bv_auth_token') ||
        localStorage.getItem('token') ||
        '';

      const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
      const hasBody = options.body !== undefined && options.body !== null;

      const defaultHeaders = {
        Accept: 'application/json',
        'Accept-Language': (window.BVi18n && window.BVi18n.currentLang) || 'en'
      };
      if (hasBody && !isFormData) {
        defaultHeaders['Content-Type'] = 'application/json';
      }
      if (token) {
        defaultHeaders.Authorization = `Bearer ${token}`;
      }

      const headers = normalizeHeaders(defaultHeaders, options.headers);
      const {
        token: _ignoredToken,
        timeout: _ignoredTimeout,
        headers: _ignoredHeaders,
        ...fetchOptions
      } = options;

      const response = await fetch(url, {
        ...fetchOptions,
        headers,
        signal: controller.signal,
        credentials: options.credentials || 'same-origin'
      });

      clearTimeout(timeoutId);

      let payload = null;
      if (response.status !== 204) {
        const contentType = response.headers.get('content-type') || '';
        const rawText = await response.text();
        if (rawText) {
          if (contentType.includes('application/json')) {
            try {
              payload = JSON.parse(rawText);
            } catch {
              payload = rawText;
            }
          } else {
            payload = rawText;
          }
        }
      }

      if (!response.ok) {
        const message =
          (payload && typeof payload === 'object' && (payload.message || payload.error)) ||
          `Request failed (${response.status})`;

        if (response.status === 401) {
          if (!options.skipAuthClear) {
            localStorage.removeItem('bv_auth_token');
            localStorage.removeItem('token');
          }
          throw new ApiError(message, 401, 'UNAUTHORIZED', payload);
        }
        if (response.status === 403) {
          throw new ApiError(message, 403, 'FORBIDDEN', payload);
        }
        if (response.status === 422 || response.status === 400) {
          throw new ApiError(message, response.status, 'VALIDATION_ERROR', payload);
        }
        throw new ApiError(message, response.status, 'SERVER_ERROR', payload);
      }

      return payload;
    } catch (err) {
      clearTimeout(timeoutId);
      if (err instanceof ApiError) throw err;
      if (err && err.name === 'AbortError') {
        throw new ApiError('Request timed out. Please retry.', 408, 'TIMEOUT');
      }
      throw new ApiError(
        err && err.message ? err.message : 'Network connection unavailable.',
        0,
        'NETWORK_ERROR'
      );
    }
  },

  login(credentials) {
    return this.request(getEndpoint('authLogin', '/auth/login'), {
      method: 'POST',
      skipAuthClear: true,
      body: JSON.stringify(credentials)
    });
  },
  register(data) {
    return this.request(getEndpoint('authRegister', '/auth/register'), {
      method: 'POST',
      skipAuthClear: true,
      body: JSON.stringify(data)
    });
  },
  getDestinations(params = {}) {
    const q = buildQueryString(params);
    const base = getEndpoint('destinations', '/destinations');
    return this.request(`${base}${q ? `?${q}` : ''}`);
  },
  getPackages(params = {}) {
    const q = buildQueryString(params);
    const base = getEndpoint('packages', '/packages');
    return this.request(`${base}${q ? `?${q}` : ''}`);
  },
  getPackageById(id) {
    const ep = getEndpoint('packageDetail', (pkgId) => `/packages/${encodeURIComponent(pkgId)}`);
    const path = typeof ep === 'function' ? ep(id) : `${ep}/${encodeURIComponent(id)}`;
    return this.request(path);
  },
  getDepartures(packageId) {
    const base = getEndpoint('departures', '/departures');
    return this.request(`${base}?packageId=${encodeURIComponent(packageId)}`);
  },
  async createBookingRequest(data) {
    const payload = data || {};
    let departureId = payload.departureId;

    if (!departureId && payload.packageId) {
      try {
        const depRes = await this.getDepartures(payload.packageId);
        const list = Array.isArray(depRes)
          ? depRes
          : (depRes?.departures || depRes?.items || depRes?.data || []);

        const openDeps = list.filter(
          (d) =>
            (d.status || 'open') === 'open' &&
            Number(d.bookedSeats ?? 0) < Number(d.totalCapacity ?? Infinity)
        );

        const targetTime = payload.departureDate ? new Date(payload.departureDate).getTime() : NaN;
        openDeps.sort((a, b) => {
          if (Number.isNaN(targetTime)) return 0;
          return (
            Math.abs(new Date(a.departureDate).getTime() - targetTime) -
            Math.abs(new Date(b.departureDate).getTime() - targetTime)
          );
        });

        const chosen = openDeps[0];
        if (chosen && (chosen._id || chosen.id)) {
          departureId = chosen._id || chosen.id;
        }
      } catch {
        // Fall through so the backend can report if no open departure exists
      }
    }

    const count =
      (payload.travelers?.adults || 0) +
      (payload.travelers?.children || 0) +
      (payload.travelers?.infants || 0) || 1;

    const lead = payload.traveler || {};
    const travelers = Array.isArray(payload.travelers)
      ? payload.travelers
      : Array.from({ length: count }, (_, idx) => ({
          fullName: idx === 0 ? (lead.fullName || 'Lead Traveler') : `Traveler ${idx + 1}`,
          email: lead.email || 'guest@example.com',
          passportOrId: lead.passportOrId || lead.phone || `ID-${idx + 1}`
        }));

    const body = {
      ...payload,
      packageId: payload.packageId,
      departureId: departureId || payload.packageId,
      departureDate: payload.departureDate,
      travelers
    };

    return this.request(getEndpoint('bookings', '/bookings'), {
      method: 'POST',
      body: JSON.stringify(body)
    });
  },
  getBookings() {
    return this.request(getEndpoint('bookings', '/bookings'));
  },
  getMyBookings() {
    const base = getEndpoint('bookings', '/bookings');
    return this.request(`${base}/me`);
  },
  getBookingById(id) {
    const ep = getEndpoint('bookingDetail', (bId) => `/bookings/${encodeURIComponent(bId)}`);
    const path = typeof ep === 'function' ? ep(id) : `${ep}/${encodeURIComponent(id)}`;
    return this.request(path);
  },
  createCancellationRequest(data) {
    return this.request(getEndpoint('cancellations', '/cancellations'), {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  getVoucher(id) {
    const ep = getEndpoint('vouchers', (vId) => `/vouchers/${encodeURIComponent(vId)}`);
    const path = typeof ep === 'function' ? ep(id) : `${ep}/${encodeURIComponent(id)}`;
    return this.request(path);
  },
  subscribeNewsletter(email) {
    return this.request(getEndpoint('newsletter', '/newsletter'), {
      method: 'POST',
      body: JSON.stringify({ email })
    });
  }
};