/**
 * Customer Dashboard, My Bookings, Saved Trips & Cancellation Request Controller
 */
window.BVCurrency = {
  STORAGE_KEY: 'bv_display_currency',
  // Snapshot USD -> INR rate as of 2026-12-24; replace with a live FX endpoint if desired
  INR_PER_USD: 92.85915,

  getCurrency() {
    const saved = localStorage.getItem(this.STORAGE_KEY);
    return saved === 'USD' || saved === 'INR' ? saved : 'INR';
  },

  setCurrency(currency) {
    const next = currency === 'USD' ? 'USD' : 'INR';
    localStorage.setItem(this.STORAGE_KEY, next);
    window.dispatchEvent(new CustomEvent('bv:currency-changed', { detail: { currency: next } }));
    return next;
  },

  convert(amount, fromCurrency = 'INR', toCurrency = this.getCurrency()) {
    const value = Number(amount);
    if (!Number.isFinite(value)) return 0;

    const from = String(fromCurrency || 'INR').toUpperCase();
    const to = String(toCurrency || 'INR').toUpperCase();
    if (from === to) return value;

    const inINR = from === 'USD' ? value * this.INR_PER_USD : value;
    if (to === 'INR') return Number(inINR.toFixed(2));
    if (to === 'USD') return Number((inINR / this.INR_PER_USD).toFixed(2));
    return value;
  },

  format(amount, fromCurrency = 'INR', toCurrency = this.getCurrency()) {
    const target = toCurrency === 'USD' ? 'USD' : 'INR';
    const converted = this.convert(amount, fromCurrency, target);

    if (target === 'INR' && typeof window.BVUI?.formatINR === 'function') {
      return window.BVUI.formatINR(Math.round(converted));
    }

    return new Intl.NumberFormat(target === 'USD' ? 'en-US' : 'en-IN', {
      style: 'currency',
      currency: target,
      minimumFractionDigits: target === 'USD' ? 2 : 0,
      maximumFractionDigits: target === 'USD' ? 2 : 0
    }).format(converted);
  }
};

window.BVDashboard = {
  _lastBookings: [],
  _lastCancellations: [],
  _currencyListenerBound: false,

  isLive() {
    return !window.BVDataService?.isMock?.() && Boolean(window.BVApi);
  },

  unwrapList(res) {
    if (Array.isArray(res)) return res;
    if (Array.isArray(res?.items)) return res.items;
    if (Array.isArray(res?.bookings)) return res.bookings;
    if (Array.isArray(res?.cancellations)) return res.cancellations;
    if (Array.isArray(res?.data)) return res.data;
    if (Array.isArray(res?.data?.items)) return res.data.items;
    return [];
  },

  formatCurrency(amount, baseCurrency = 'INR', targetCurrency = null) {
    const target = targetCurrency || window.BVCurrency?.getCurrency() || 'INR';
    if (window.BVCurrency) {
      return window.BVCurrency.format(amount, baseCurrency, target);
    }
    const num = Number(amount) || 0;
    return typeof window.BVUI?.formatINR === 'function'
      ? window.BVUI.formatINR(num)
      : `${target} ${num.toLocaleString()}`;
  },

  bindCurrencySwitcher(selectId = 'bvCurrencySelect', onChange = null) {
    const sel = document.getElementById(selectId);
    if (!sel || !window.BVCurrency) return;

    sel.value = window.BVCurrency.getCurrency();
    if (!sel.dataset.bvBound) {
      sel.dataset.bvBound = '1';
      sel.addEventListener('change', () => {
        const next = window.BVCurrency.setCurrency(sel.value);
        if (typeof onChange === 'function') onChange(next);
      });
    }
  },

  bindCurrencySync(rerenderFn) {
    if (this._currencyListenerBound) return;
    this._currencyListenerBound = true;
    window.addEventListener('bv:currency-changed', (e) => {
      const next = e.detail?.currency || window.BVCurrency?.getCurrency() || 'INR';
      document.querySelectorAll('#bvCurrencySelect, [data-currency-select]').forEach((sel) => {
        if (sel.value !== next) sel.value = next;
      });
      if (typeof rerenderFn === 'function') rerenderFn(next);
    });
  },

  normalizeBooking(r = {}) {
    const doc = r?.booking || r?.data || r || {};
    const pkgObj =
      (doc.package && typeof doc.package === 'object' && doc.package) ||
      (doc.departureId?.packageId && typeof doc.departureId.packageId === 'object' && doc.departureId.packageId) ||
      (doc.departure?.packageId && typeof doc.departure.packageId === 'object' && doc.departure.packageId) ||
      null;

    const pkgId =
      doc.packageId ||
      pkgObj?._id ||
      pkgObj?.id ||
      doc.departureId?.packageId ||
      doc.departure?.packageId ||
      '';

    const localPkg = (window.BV_PACKAGES || []).find((p) => String(p.id) === String(pkgId));
    const rawAmount =
      doc.priceBreakdown?.total > 0
        ? doc.priceBreakdown.total
        : doc.estimatedTotalINR ??
          doc.totalINR ??
          doc.totalAmountINR ??
          doc.totalAmount ??
          doc.totalPrice ??
          doc.grandTotal ??
          doc.amountINR ??
          doc.amount ??
          doc.price ??
          0;
    const amount = Number(rawAmount);

    const currency = String(
      doc.currency ||
      doc.priceBreakdown?.currency ||
      pkgObj?.currency ||
      localPkg?.currency ||
      'INR'
    ).toUpperCase();

    return {
      id: doc._id || doc.id || '',
      ref: doc.ref || doc.bookingRef || doc.reference || doc._id || doc.id || 'PENDING',
      packageTitle:
        doc.packageTitle ||
        pkgObj?.title ||
        localPkg?.title ||
        doc.title ||
        'Travel Package',
      stateName:
        doc.stateName ||
        doc.destinationName ||
        doc.destination ||
        pkgObj?.stateName ||
        localPkg?.stateName ||
        doc.region ||
        '',
      departureDate:
        doc.departureDate ||
        doc.travelDate ||
        doc.departureId?.departureDate ||
        doc.departure?.departureDate ||
        doc.createdAt ||
        '',
      estimatedTotalINR: Number.isFinite(amount) ? amount : 0,
      currency,
      status: String(doc.status || 'pending_verification').toLowerCase()
    };
  },

  normalizeCancellation(c = {}) {
    return {
      id: c.id || c._id || c.requestId || 'CXL-LIVE',
      bookingRef: c.bookingRef || c.ref || c.bookingId || '',
      reason: c.reason || '',
      status: String(c.status || 'cancellation_requested').toLowerCase()
    };
  },

  updateSourceNotice() {
    const notice = document.getElementById('bookingsSourceNotice');
    if (!notice) return;
    if (this.isLive()) {
      notice.className = 'alert alert-success mb-6';
      notice.innerHTML = '<span>Showing your live reservation history.</span>';
    } else {
      notice.className = 'alert alert-info mb-6';
      notice.innerHTML = '<span>Showing reservation requests submitted in this browser session.</span>';
    }
  },

  async fetchBookings() {
    if (!this.isLive()) {
      return window.BVDataService.getPreviewRequests().map((r) => this.normalizeBooking(r));
    }
    try {
      const res = await window.BVApi.getMyBookings();
      return this.unwrapList(res).map((r) => this.normalizeBooking(r));
    } catch (err) {
      if (err?.status === 404 && typeof window.BVApi.getBookings === 'function') {
        const res = await window.BVApi.getBookings();
        return this.unwrapList(res).map((r) => this.normalizeBooking(r));
      }
      if (err?.status === 401) {
        window.BVUI?.toast?.('Session expired. Please sign in again.', 'warning');
      } else {
        window.BVUI?.toast?.(err?.message || 'Failed to load bookings.', 'error');
      }
      return [];
    }
  },

  async fetchCancellations() {
    const preview = window.BVDataService.getPreviewCancellations().map((c) => this.normalizeCancellation(c));
    if (!this.isLive() || !window.BV_CONFIG?.endpoints?.cancellations) {
      return preview;
    }
    try {
      const res = await window.BVApi.request(window.BV_CONFIG.endpoints.cancellations);
      const list = this.unwrapList(res).map((c) => this.normalizeCancellation(c));
      return list.length ? list : preview;
    } catch {
      return preview;
    }
  },

  getAllSavedItems() {
    const ids = window.BVStorage.getSavedIds();
    const pkgs = window.BV_PACKAGES || [];
    const dests = window.BV_DESTINATIONS || [];
    return ids.map((id) => {
      const p = pkgs.find((x) => x.id === id);
      if (p) return { kind: 'package', data: p };
      const d = dests.find((x) => x.id === id);
      if (d) return { kind: 'destination', data: d };
      return null;
    }).filter(Boolean);
  },

  async initDashboard() {
    const saved = this.getAllSavedItems();
    const user = window.BVStorage.get(window.BV_CONFIG.storageKeys.previewUser, null);

    const welcomeEl = document.getElementById('dashWelcomeName');
    if (welcomeEl) welcomeEl.textContent = user?.name || 'Traveler';

    const [reqs, cancels] = await Promise.all([
      this.fetchBookings(),
      this.fetchCancellations()
    ]);
    this._lastBookings = reqs;
    this._lastCancellations = cancels;

    document.getElementById('kpiTotalTrips')?.replaceChildren(document.createTextNode(String(reqs.length)));
    document.getElementById('kpiSavedTrips')?.replaceChildren(document.createTextNode(String(saved.length)));
    document.getElementById('kpiCancels')?.replaceChildren(document.createTextNode(String(cancels.length)));

    const rerender = () => {
      this.renderBookingsTable('dashBookingsMount', this._lastBookings);
      this.renderCancellationsList('dashCancelsMount', this._lastCancellations);
    };

    this.bindCurrencySwitcher('bvCurrencySelect', rerender);
    this.bindCurrencySync(rerender);

    this.renderBookingsTable('dashBookingsMount', reqs);
    this.renderSavedGrid('dashSavedMount', saved);
    this.renderCancellationsList('dashCancelsMount', cancels);

    document.querySelectorAll('[data-dash-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-dash-tab');
        document.querySelectorAll('[data-dash-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('[data-dash-panel]').forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-dash-panel') !== target));
      });
    });

    const langSel = document.getElementById('dashLanguageSelect');
    if (langSel) {
      langSel.innerHTML = window.BV_CONFIG.languages.map((l) => `<option value="${l.code}">${l.native} (${l.name})</option>`).join('');
      langSel.value = window.BVi18n.currentLang;
      langSel.addEventListener('change', async (e) => {
        await window.BVi18n.setLanguage(e.target.value);
        window.BVUI.toast('Language preference updated.', 'success');
      });
    }

    document.getElementById('dashLogoutBtn')?.addEventListener('click', () => {
      if (window.BVAuth?.logout) {
        window.BVAuth.logout();
        return;
      }
      localStorage.removeItem('bv_auth_token');
      localStorage.removeItem('token');
      window.BVStorage.remove(window.BV_CONFIG.storageKeys.previewUser);
      window.BVUI.toast('Signed out.', 'info');
      setTimeout(() => (window.location.href = 'index.html'), 400);
    });
  },

  async initMyBookingsPage() {
    this.updateSourceNotice();
    const reqs = await this.fetchBookings();
    this._lastBookings = reqs;

    const rerender = () => this.renderBookingsTable('myBookingsMount', this._lastBookings);
    this.bindCurrencySwitcher('bvCurrencySelect', rerender);
    this.bindCurrencySync(rerender);
    rerender();
  },

  initSavedPage() {
    const render = () => {
      const saved = this.getAllSavedItems();
      this.renderSavedGrid('savedTripsMount', saved);
    };
    render();
    window.addEventListener('bv:saved-changed', render);
  },

  async initCancellationPage() {
    const t = (k) => window.BVi18n.t(k);
    const reqs = await this.fetchBookings();
    this._lastBookings = reqs;

    const sel = document.getElementById('cancelBookingSelect');
    const renderSelectOptions = () => {
      if (!sel) return;
      if (reqs.length === 0) {
        sel.innerHTML = `<option value="">No reservation requests found — enter reference below</option>`;
      } else {
        sel.innerHTML = reqs
          .map((r) => {
            const amt = this.formatCurrency(r.estimatedTotalINR, r.currency);
            return `<option value="${window.BVUI.escapeHTML(r.ref)}">${window.BVUI.escapeHTML(r.ref)} — ${window.BVUI.escapeHTML(r.packageTitle)} (${window.BVUI.escapeHTML(amt)})</option>`;
          })
          .join('');
      }
    };

    renderSelectOptions();
    this.bindCurrencySwitcher('bvCurrencySelect', renderSelectOptions);
    this.bindCurrencySync(renderSelectOptions);

    const renderHistory = async () => {
      const cancels = await this.fetchCancellations();
      this._lastCancellations = cancels;
      this.renderCancellationsList('cancelHistoryMount', cancels);
    };
    await renderHistory();

    document.getElementById('cancelRequestForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ref = (sel?.value || document.getElementById('cancelManualRef')?.value || '').trim();
      const reasonEl = document.getElementById('cancelReason');
      const reason = reasonEl?.value.trim();
      if (!ref) {
        window.BVUI.toast('Please select or enter a booking reference.', 'error');
        return;
      }
      if (!reason || reason.length < 8) {
        window.BVValidate.setFieldError(reasonEl, 'Please provide a brief reason (min. 8 characters).');
        return;
      }
      window.BVValidate.setFieldError(reasonEl, '');

      const confirmed = await window.BVUI.confirmModal({
        title: t('cancellation.confirmModalTitle'),
        body: t('cancellation.confirmModalDesc'),
        confirmLabel: t('common.submit'),
        cancelLabel: t('common.cancel'),
        danger: true
      });
      if (!confirmed) return;

      if (this.isLive()) {
        try {
          await window.BVApi.createCancellationRequest({ bookingRef: ref, reason });
        } catch (err) {
          window.BVUI.toast(err?.message || 'Could not submit cancellation request.', 'error');
          return;
        }
      } else {
        window.BVDataService.savePreviewCancellation({ bookingRef: ref, reason });
      }

      reasonEl.value = '';
      await renderHistory();
      window.BVUI.toast(t('cancellation.submitSuccess'), 'success', 4500);
    });
  },

  renderStatusBadge(status) {
    const key = String(status || '').toLowerCase();
    const map = {
      confirmed: ['Confirmed', 'badge-success'],
      reserved: ['Reserved', 'badge-success'],
      cancelled: ['Cancelled', 'badge-error'],
      void: ['Void', 'badge-error'],
      cancellation_requested: ['Cancellation Requested', 'badge-warning'],
      pending_verification: ['Pending Verification', 'badge-warning'],
      pending_confirmation: ['Pending Confirmation', 'badge-warning'],
      pending_backend_confirmation: ['Pending Confirmation', 'badge-warning']
    };
    const [label, cls] = map[key] || ['Pending Verification', 'badge-warning'];
    return `<span class="badge ${cls}">${window.BVUI.escapeHTML(label)}</span>`;
  },

  renderBookingsTable(mountId, reqs) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);
    const activeCurrency = window.BVCurrency?.getCurrency() || 'INR';

    if (!reqs || reqs.length === 0) {
      mount.innerHTML = window.BVComponents.emptyState(
        t('dashboard.noBookingsTitle'),
        t('dashboard.noBookingsDesc'),
        t('common.explore'),
        'destinations.html'
      );
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>${t('common.reference')}</th>
              <th>${t('voucher.package')}</th>
              <th>${t('common.date')}</th>
              <th>${t('common.amount')} (${window.BVUI.escapeHTML(activeCurrency)})</th>
              <th>${t('common.status')}</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${reqs.map((r) => {
              const isCancelled = ['cancelled', 'void'].includes(r.status);
              const voucherTarget = r.id || r.ref;
              const formattedAmount = this.formatCurrency(r.estimatedTotalINR, r.currency, activeCurrency);
              return `
                <tr>
                  <td><strong>${window.BVUI.escapeHTML(r.ref)}</strong></td>
                  <td>${window.BVUI.escapeHTML(r.packageTitle)}<div style="font-size:12px;color:var(--color-text-secondary)">${window.BVUI.escapeHTML(r.stateName)}</div></td>
                  <td>${r.departureDate ? window.BVUI.formatDateIN(r.departureDate) : '—'}</td>
                  <td class="currency-amount">${window.BVUI.escapeHTML(formattedAmount)}</td>
                  <td>${this.renderStatusBadge(r.status)}</td>
                  <td>
                    <div class="flex gap-2">
                      <a href="voucher.html?ref=${encodeURIComponent(voucherTarget)}${isCancelled ? '&status=cancelled' : ''}" class="btn btn-outline btn-sm">Voucher</a>
                      ${isCancelled
                        ? '<span class="btn btn-outline btn-sm" aria-disabled="true" style="opacity:0.55;pointer-events:none">Cancelled</span>'
                        : `<a href="cancellation.html?ref=${encodeURIComponent(r.ref)}" class="btn btn-danger-outline btn-sm">Cancel Req.</a>`
                      }
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  renderSavedGrid(mountId, items) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);
    if (!items || items.length === 0) {
      mount.innerHTML = window.BVComponents.emptyState(
        t('dashboard.noSavedTitle'),
        t('dashboard.noSavedDesc'),
        t('common.explore'),
        'destinations.html'
      );
      return;
    }
    mount.innerHTML = `<div class="grid grid-3">${items.map((entry) =>
      entry.kind === 'package'
        ? window.BVComponents.packageCard(entry.data)
        : window.BVComponents.destinationCard(entry.data)
    ).join('')}</div>`;
  },

  renderCancellationsList(mountId, cancels) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);
    if (!cancels || cancels.length === 0) {
      mount.innerHTML = window.BVComponents.emptyState(t('dashboard.noCancellationsTitle'), t('dashboard.noCancellationsDesc'));
      return;
    }
    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Request ID</th>
              <th>Booking Ref</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${cancels.map((c) => `
              <tr>
                <td><strong>${window.BVUI.escapeHTML(c.id)}</strong></td>
                <td>${window.BVUI.escapeHTML(c.bookingRef)}</td>
                <td>${window.BVUI.escapeHTML(c.reason)}</td>
                <td>${this.renderStatusBadge(c.status)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
};