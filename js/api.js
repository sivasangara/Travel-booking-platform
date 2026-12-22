/**
 * Centralized Backend-Ready API Layer
 * Handles async/await Fetch calls, structured error codes (400/401/403/500/network),
 * timeout protection, and clean separation from mock preview adapters.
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

window.BVApi = {
  ApiError,

  async request(path, options = {}) {
    const config = window.BV_CONFIG;
    const url = `${config.apiBaseUrl}${path}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), options.timeout || 12000);

    try {
      const headers = Object.assign(
        {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'Accept-Language': (window.BVi18n && window.BVi18n.currentLang) || 'en'
        },
        options.headers || {}
      );

      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
        credentials: options.credentials || 'same-origin'
      });

      clearTimeout(timeoutId);

      let payload = null;
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        payload = await response.json();
      } else {
        payload = await response.text();
      }

      if (!response.ok) {
        const message = (payload && payload.message) || `Request failed (${response.status})`;
        if (response.status === 401) {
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
      if (err.name === 'AbortError') {
        throw new ApiError('Request timed out. Please retry.', 408, 'TIMEOUT');
      }
      throw new ApiError('Network connection unavailable.', 0, 'NETWORK_ERROR');
    }
  },

  getDestinations(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.request(`${window.BV_CONFIG.endpoints.destinations}${q ? `?${q}` : ''}`);
  },
  getPackages(params = {}) {
    const q = new URLSearchParams(params).toString();
    return this.request(`${window.BV_CONFIG.endpoints.packages}${q ? `?${q}` : ''}`);
  },
  getPackageById(id) {
    return this.request(window.BV_CONFIG.endpoints.packageDetail(id));
  },
  getDepartures(packageId) {
    return this.request(`${window.BV_CONFIG.endpoints.departures}?packageId=${encodeURIComponent(packageId)}`);
  },
  createBookingRequest(data) {
    return this.request(window.BV_CONFIG.endpoints.bookings, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  getBookings() {
    return this.request(window.BV_CONFIG.endpoints.bookings);
  },
  getBookingById(id) {
    return this.request(window.BV_CONFIG.endpoints.bookingDetail(id));
  },
  createCancellationRequest(data) {
    return this.request(window.BV_CONFIG.endpoints.cancellations, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  },
  getVoucher(id) {
    return this.request(window.BV_CONFIG.endpoints.vouchers(id));
  }
};
