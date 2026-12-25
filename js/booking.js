/**
 * End-to-End Booking Flow Controller
 * Pages: traveler-details.html → checkout.html → booking-confirmation.html
 * Security: Never writes sensitive PII/cards to LocalStorage. Never fakes confirmed booking status.
 */
window.BVBookingFlow = {
  currencyConfig: {
    INR: { symbol: '₹', locale: 'en-IN', inrPerUnit: 1, decimals: 0 },
    USD: { symbol: '$', locale: 'en-US', inrPerUnit: 92.85915, decimals: 0 },
    EUR: { symbol: '€', locale: 'de-DE', inrPerUnit: 99.49, decimals: 0 },
    GBP: { symbol: '£', locale: 'en-GB', inrPerUnit: 118.9279, decimals: 0 },
    AED: { symbol: 'AED ', locale: 'en-AE', inrPerUnit: 25.27856, decimals: 0 },
  },

  normalizeCurrency(code) {
    const upper = String(code || 'INR').trim().toUpperCase();
    return this.currencyConfig[upper] ? upper : 'INR';
  },

  formatCurrencyFromINR(inrAmount, currencyCode = 'INR') {
    const code = this.normalizeCurrency(currencyCode);
    const cfg = this.currencyConfig[code] || this.currencyConfig.INR;
    const numeric = Number(inrAmount) || 0;
    if (code === 'INR' && typeof window.BVUI?.formatINR === 'function') {
      return window.BVUI.formatINR(numeric);
    }
    const converted = numeric / cfg.inrPerUnit;
    const formatted = new Intl.NumberFormat(cfg.locale, {
      minimumFractionDigits: cfg.decimals,
      maximumFractionDigits: cfg.decimals,
    }).format(converted);
    return `${cfg.symbol}${formatted}`;
  },

 unwrapBookingPayload(raw, fallback = {}) {
    const doc = raw?.booking || raw?.data || raw || {};
    const status = String(doc.status || fallback.status || 'pending_confirmation');
    const isServerConfirmed = Boolean(
      doc.isServerConfirmed ||
      doc.isBackendConfirmed ||
      fallback.isServerConfirmed ||
      fallback.isBackendConfirmed ||
      (doc._id && !doc.isPreview)
    );

    const rawAmount =
      doc.estimatedTotalINR ??
      doc.totalINR ??
      doc.totalAmountINR ??
      doc.totalAmount ??
      doc.totalPrice ??
      doc.grandTotal ??
      doc.amountINR ??
      doc.amount ??
      doc.price;

    const parsedAmount = Number(rawAmount);
    const fallbackAmount = Number(fallback.estimatedTotalINR ?? 0);
    const estimatedTotalINR =
      Number.isFinite(parsedAmount) && parsedAmount > 0
        ? parsedAmount
        : (Number.isFinite(fallbackAmount) && fallbackAmount > 0 ? fallbackAmount : 0);

    return {
      ...fallback,
      ...doc,
      id: doc._id || doc.id || fallback.id || '',
      ref: doc.ref || doc.reference || doc.bookingRef || fallback.ref || 'PENDING',
      packageTitle:
        doc.packageTitle ||
        doc.package?.title ||
        doc.departureId?.packageId?.title ||
        fallback.packageTitle ||
        'Travel Package',
      stateName:
        doc.stateName ||
        doc.destination ||
        doc.package?.stateName ||
        doc.departureId?.packageId?.stateName ||
        fallback.stateName ||
        'India',
      departureDate:
        doc.departureDate ||
        doc.departure?.departureDate ||
        doc.departureId?.departureDate ||
        fallback.departureDate ||
        '',
      travelers:
        doc.travelers && !Array.isArray(doc.travelers)
          ? doc.travelers
          : (Array.isArray(doc.travelers) && doc.travelers.length
              ? { adults: doc.travelers.length, children: 0, infants: 0 }
              : (fallback.travelers || { adults: 2, children: 0, infants: 0 })),
      estimatedTotalINR,
      status,
      isServerConfirmed,
      isPreview: Boolean(doc.isPreview ?? (!isServerConfirmed && fallback.isPreview)),
    };
  },

  async getDraftAndPackage() {
    const params = new URLSearchParams(window.location.search);
    const storedDraft = window.BVStorage.getSession('bv_booking_draft', null);
    const requestedPkgId = params.get('packageId');
    const pkgId = requestedPkgId || storedDraft?.packageId || 'PKG-LA-001';
    const pkg = await window.BVDataService.getPackageById(pkgId);

    const samePackageDraft = storedDraft && String(storedDraft.packageId) === String(pkgId);
    const currency = this.normalizeCurrency(
      params.get('currency') ||
      storedDraft?.displayCurrency ||
      window.BVStorage.get('bv_display_currency', 'INR')
    );

    const d = new Date();
    d.setDate(d.getDate() + 14);
    const defaultDate = d.toISOString().split('T')[0];

    const draft = {
      packageId: pkgId,
      departureDate: (samePackageDraft && storedDraft.departureDate) || defaultDate,
      adults: Math.max(1, Number(samePackageDraft ? storedDraft.adults : 2) || 2),
      children: Math.max(0, Number(samePackageDraft ? storedDraft.children : 0) || 0),
      infants: Math.max(0, Number(samePackageDraft ? storedDraft.infants : 0) || 0),
      displayCurrency: currency,
      ...(samePackageDraft && storedDraft.leadTraveler ? { leadTraveler: storedDraft.leadTraveler } : {}),
    };

    window.BVStorage.setSession('bv_booking_draft', draft);
    return { draft, pkg };
  },

  renderSummaryCard(pkg, draft, options = {}) {
    const t = (k) => window.BVi18n.t(k);
    const est = window.BVDataService.calculateEstimateINR(
      pkg,
      draft.adults,
      draft.children,
      draft.infants
    );
    const currency = this.normalizeCurrency(draft.displayCurrency);
    const fmt = (amt) => this.formatCurrencyFromINR(amt, currency);
    const img = (pkg.images && pkg.images[0]) || pkg.image || 'assets/images/rajasthan.jpg';
    const stateLabel = pkg.stateName || pkg.destination || 'India';
    const showPicker = options.allowCurrencySwitch !== false;
    const selectId = options.selectId || 'bvSummaryCurrencySelect';

    return `
      <div class="panel-card" style="position:sticky;top:calc(var(--header-height) + 16px)">
        <div class="flex gap-3 mb-4">
          <img src="${img}" alt="${window.BVUI.escapeHTML(pkg.title)}" style="width:88px;height:68px;object-fit:cover;border-radius:8px;flex-shrink:0" />
          <div>
            <span class="badge badge-purple" style="font-size:10px;margin-bottom:4px">${window.BVUI.escapeHTML(stateLabel)}</span>
            <h4 style="font-size:15px">${window.BVUI.escapeHTML(pkg.title)}</h4>
            <div style="font-size:12px;color:var(--color-text-secondary)">${pkg.durationDays ?? 5}D / ${pkg.durationNights ?? 4}N</div>
          </div>
        </div>
        <hr style="border:none;border-top:1px solid var(--color-border);margin:14px 0" />
        <div class="summary-line">
          <span>${t('hero.dateLabel')}</span>
          <strong>${window.BVUI.formatDateIN(draft.departureDate)}</strong>
        </div>
        <div class="summary-line">
          <span>${t('common.travelers')}</span>
          <strong>${draft.adults}A${draft.children ? ` · ${draft.children}C` : ''}${draft.infants ? ` · ${draft.infants}I` : ''}</strong>
        </div>
        <div class="summary-line" style="align-items:center;gap:8px">
          <span>Display Currency</span>
          ${showPicker ? `
            <select id="${selectId}" class="form-control form-control-sm" style="width:auto;min-width:110px" aria-label="Display Currency">
              <option value="INR" ${currency === 'INR' ? 'selected' : ''}>INR (₹)</option>
              <option value="USD" ${currency === 'USD' ? 'selected' : ''}>USD ($)</option>
              <option value="EUR" ${currency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
              <option value="GBP" ${currency === 'GBP' ? 'selected' : ''}>GBP (£)</option>
              <option value="AED" ${currency === 'AED' ? 'selected' : ''}>AED</option>
            </select>
          ` : `<strong>${currency}</strong>`}
        </div>
        <hr style="border:none;border-top:1px solid var(--color-border);margin:14px 0" />
        <div class="summary-line">
          <span>${t('booking.basePrice')}</span>
          <span class="currency-amount">${fmt(est.baseTotal)}</span>
        </div>
        <div class="summary-line">
          <span>${t('booking.additionalCharges')}</span>
          <span class="currency-amount">${fmt(est.serviceFee)}</span>
        </div>
        ${est.discount ? `
          <div class="summary-line" style="color:var(--color-success)">
            <span>${t('booking.discount')}</span>
            <span class="currency-amount">− ${fmt(est.discount)}</span>
          </div>` : ''}
        <div class="summary-line">
          <span>${t('booking.taxes')}</span>
          <span class="currency-amount">${fmt(est.gst)}</span>
        </div>
        <div class="summary-total">
          <span>${t('booking.finalTotal')}</span>
          <span class="currency-amount">${fmt(est.estimatedTotal)}</span>
        </div>
        <p class="form-hint mt-3">
          ${t('booking.authoritativeNote')}${currency !== 'INR' ? ` Indicative ${currency} estimate; final settlement is in INR (${window.BVUI.formatINR(est.estimatedTotal)}).` : ''}
        </p>
      </div>
    `;
  },

  mountCurrencySummary(mountId, pkg, draft, selectId) {
    const mount = document.getElementById(mountId);
    if (!mount) return;

    const render = () => {
      mount.innerHTML = this.renderSummaryCard(pkg, draft, { selectId });
      document.getElementById(selectId)?.addEventListener('change', (e) => {
        draft.displayCurrency = this.normalizeCurrency(e.target.value);
        window.BVStorage.set('bv_display_currency', draft.displayCurrency);
        window.BVStorage.setSession('bv_booking_draft', draft);
        render();
      });
    };

    render();
  },

  async initTravelerPage() {
    const { draft, pkg } = await this.getDraftAndPackage();
    const t = (k) => window.BVi18n.t(k);
    if (!pkg) return;

    const progress = document.getElementById('bookingProgressMount');
    if (progress) progress.innerHTML = window.BVComponents.bookingProgress(2);

    this.mountCurrencySummary('travelerSummaryMount', pkg, draft, 'travCurrencySelect');

    const ccSel = document.getElementById('travCountryCode');
    if (ccSel) {
      ccSel.innerHTML = window.BV_CONFIG.countryCodes.map((c) => `<option value="${c.code}">${c.label}</option>`).join('');
      ccSel.value = draft.leadTraveler?.countryCode || '+91';
    }
    const stSel = document.getElementById('travState');
    if (stSel) {
      stSel.innerHTML = `<option value="">${t('common.state')}</option>` +
        [...window.BV_STATES].sort((a, b) => a.name.localeCompare(b.name))
          .map((s) => `<option value="${s.name}">${s.name}</option>`).join('');
      if (draft.leadTraveler?.state) stSel.value = draft.leadTraveler.state;
    }

    const form = document.getElementById('travelerForm');
    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      window.BVValidate.clearFormErrors(form);

      const fullName = document.getElementById('travName');
      const email = document.getElementById('travEmail');
      const phone = document.getElementById('travPhone');
      const cc = document.getElementById('travCountryCode')?.value || '+91';
      const pincode = document.getElementById('travPincode');
      const dob = document.getElementById('travDob');
      const state = document.getElementById('travState');
      const city = document.getElementById('travCity');
      const notes = document.getElementById('travNotes');

      let valid = true;
      if (!fullName.value.trim() || fullName.value.trim().length < 2) {
        window.BVValidate.setFieldError(fullName, t('validation.required'));
        valid = false;
      }
      if (!window.BVValidate.isEmail(email.value)) {
        window.BVValidate.setFieldError(email, t('validation.email'));
        valid = false;
      }
      if (!window.BVValidate.isPhone(phone.value, cc)) {
        window.BVValidate.setFieldError(phone, t('validation.phone'));
        valid = false;
      }
      if (pincode.value.trim() && !window.BVValidate.isIndianPincode(pincode.value)) {
        window.BVValidate.setFieldError(pincode, t('validation.pincode'));
        valid = false;
      }

      if (!valid) {
        window.BVUI.toast('Please correct the highlighted fields.', 'error');
        return;
      }

      const updatedDraft = {
        ...draft,
        leadTraveler: {
          fullName: fullName.value.trim(),
          email: email.value.trim(),
          countryCode: cc,
          phone: phone.value.trim(),
          dob: dob?.value || '',
          state: state?.value || '',
          city: city?.value || '',
          pincode: pincode?.value.trim() || '',
          specialRequests: notes?.value.trim() || ''
        }
      };
      window.BVStorage.setSession('bv_booking_draft', updatedDraft);
      window.location.href = `checkout.html?packageId=${encodeURIComponent(pkg.id)}&currency=${encodeURIComponent(draft.displayCurrency)}`;
    });

    document.getElementById('travBackBtn')?.addEventListener('click', () => {
      window.location.href = `package-details.html?id=${encodeURIComponent(pkg.id)}&currency=${encodeURIComponent(draft.displayCurrency)}`;
    });
  },

  async initCheckoutPage() {
    const { draft, pkg } = await this.getDraftAndPackage();
    const t = (k) => window.BVi18n.t(k);
    if (!pkg) return;

    const progress = document.getElementById('bookingProgressMount');
    if (progress) progress.innerHTML = window.BVComponents.bookingProgress(3);

    this.mountCurrencySummary('checkoutSummaryMount', pkg, draft, 'checkoutCurrencySelect');

    const reviewMount = document.getElementById('checkoutTravelerReview');
    if (reviewMount) {
      const lead = draft.leadTraveler || { fullName: 'Guest Traveler', email: 'Not entered yet', countryCode: '+91', phone: '' };
      reviewMount.innerHTML = `
        <div class="grid grid-2" style="gap:12px;font-size:14px">
          <div><span class="form-hint">${t('booking.fullName')}</span><div><strong>${window.BVUI.escapeHTML(lead.fullName)}</strong></div></div>
          <div><span class="form-hint">${t('booking.email')}</span><div><strong>${window.BVUI.escapeHTML(lead.email)}</strong></div></div>
          <div><span class="form-hint">${t('booking.phone')}</span><div><strong>${window.BVUI.escapeHTML(lead.countryCode)} ${window.BVUI.escapeHTML(lead.phone)}</strong></div></div>
          <div><span class="form-hint">${t('common.state')}</span><div><strong>${window.BVUI.escapeHTML(lead.city || '—')}${lead.state ? `, ${window.BVUI.escapeHTML(lead.state)}` : ''}</strong></div></div>
        </div>
      `;
    }

    document.getElementById('checkoutForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const terms = document.getElementById('acceptTerms');
      const err = document.getElementById('termsError');
      if (!terms || !terms.checked) {
        if (err) err.textContent = t('validation.terms');
        terms?.focus();
        return;
      }
      if (err) err.textContent = '';

      const est = window.BVDataService.calculateEstimateINR(pkg, draft.adults, draft.children, draft.infants);
      const ref = `BVR-${Date.now().toString(36).toUpperCase().slice(-6)}`;

      const submitBtn = document.getElementById('submitBookingBtn');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting request...';
      }

      if (!window.BVDataService.isMock()) {
        try {
          const res = await window.BVApi.createBookingRequest({
            packageId: pkg.id,
            departureDate: draft.departureDate,
            travelers: { adults: draft.adults, children: draft.children, infants: draft.infants },
            traveler: draft.leadTraveler
          });
          const normalized = this.unwrapBookingPayload(res, {
            ref,
            packageTitle: pkg.title,
            stateName: pkg.stateName || pkg.destination || 'India',
            departureDate: draft.departureDate,
            travelers: { adults: draft.adults, children: draft.children, infants: draft.infants },
            estimatedTotalINR: est.estimatedTotal,
            displayCurrency: draft.displayCurrency,
            isServerConfirmed: true,
            isPreview: false,
          });
          window.BVStorage.removeSession('bv_booking_draft');
          window.BVStorage.setSession('bv_last_request', normalized);
          window.location.href = `booking-confirmation.html?ref=${encodeURIComponent(normalized.ref)}&currency=${encodeURIComponent(draft.displayCurrency)}`;
        } catch (apiErr) {
          window.BVUI.toast(apiErr.message || 'Unable to reach booking API.', 'error');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = t('booking.submitRequest');
          }
        }
        return;
      }

      const savedSummary = window.BVDataService.savePreviewRequest({
        ref,
        packageId: pkg.id,
        packageTitle: pkg.title,
        destinationName: pkg.title.split(' ')[0],
        stateName: pkg.stateName || pkg.destination || 'India',
        departureDate: draft.departureDate,
        travelers: { adults: draft.adults, children: draft.children, infants: draft.infants },
        estimatedTotalINR: est.estimatedTotal,
        leadName: draft.leadTraveler?.fullName || 'Guest'
      });

      window.BVStorage.removeSession('bv_booking_draft');
      window.BVStorage.setSession('bv_last_request', {
        ...savedSummary,
        displayCurrency: draft.displayCurrency,
        isServerConfirmed: false,
        isPreview: true,
      });
      window.location.href = `booking-confirmation.html?ref=${encodeURIComponent(savedSummary.ref)}&currency=${encodeURIComponent(draft.displayCurrency)}`;
    });
  },

  async initConfirmationPage() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    let last = window.BVStorage.getSession('bv_last_request', null);

    if (window.BVDataService && !window.BVDataService.isMock() && ref && window.BVApi?.getBookingById) {
      const matchesSession =
        last && [last.ref, last.reference, last.bookingRef, last._id, last.id].includes(ref);
      if (!matchesSession || !(last.isServerConfirmed || last.isBackendConfirmed)) {
        try {
          const apiDoc = await window.BVApi.getBookingById(ref);
          if (apiDoc) {
            last = this.unwrapBookingPayload(apiDoc, { ...(last || {}), ref, isServerConfirmed: true, isPreview: false });
            window.BVStorage.setSession('bv_last_request', last);
          }
        } catch {
          // Keep session or preview fallback if lookup fails
        }
      }
    }

    if (!last) {
      last =
        window.BVDataService.getPreviewRequests().find((r) => r.ref === ref) ||
        window.BVDataService.getPreviewRequests()[0];
    }

    const progress = document.getElementById('bookingProgressMount');
    if (progress) progress.innerHTML = window.BVComponents.bookingProgress(4);

    const mount = document.getElementById('confirmationMount');
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);

    if (!last) {
      mount.innerHTML = window.BVComponents.emptyState(
        'No recent reservation request',
        'Start by selecting a travel package to submit a reservation request.',
        t('common.explore'),
        'destinations.html'
      );
      return;
    }

    const record = this.unwrapBookingPayload(last, { ref: ref || 'PENDING' });
    const isCancelled = ['cancelled', 'void'].includes(String(record.status).toLowerCase());
    const isConfirmed = !isCancelled && record.isServerConfirmed;
    const travelers = record.travelers || { adults: 2, children: 0, infants: 0 };
    const amountINR = record.estimatedTotalINR ?? 0;
    const displayCurrency = this.normalizeCurrency(
      params.get('currency') || record.displayCurrency || window.BVStorage.get('bv_display_currency', 'INR')
    );

    const bannerHtml = isCancelled
      ? `<div class="alert alert-error mb-6">${window.BVUI.icons.info}<div><strong>Cancelled</strong> — This booking is cancelled and cannot be issued as a valid voucher.</div></div>`
      : isConfirmed
        ? `<div class="alert alert-success mb-6">${window.BVUI.icons.check}<div>Reservation reference <strong>${window.BVUI.escapeHTML(record.ref)}</strong> is registered with the server (${window.BVUI.escapeHTML(String(record.status).toUpperCase())}).</div></div>`
        : `<div class="alert alert-warning mb-6">${window.BVUI.icons.info}<div><strong>${t('booking.confirmationPending')}</strong> — ${t('booking.confirmationNotice')}</div></div>`;

    const badgeHtml = isCancelled
      ? `<span class="badge badge-error mb-2">Status: Cancelled</span>`
      : isConfirmed
        ? `<span class="badge badge-success mb-2">Status: ${window.BVUI.escapeHTML(String(record.status).toUpperCase())}</span>`
        : `<span class="badge badge-warning mb-2">Status: Pending Confirmation</span>`;

    const voucherBadgeHtml = isCancelled
      ? `<span class="badge badge-error">Void / Invalid</span>`
      : isConfirmed
        ? `<span class="badge badge-success">Server Verified</span>`
        : `<span class="badge badge-neutral">Preview Only</span>`;

    mount.innerHTML = `
      <div class="panel-card" style="max-width:780px;margin-inline:auto">
        ${bannerHtml}

        <div class="flex items-center justify-between flex-wrap gap-3 mb-6">
          <div>
            ${badgeHtml}
            <h2>${t('booking.confirmationTitle')}</h2>
          </div>
          <div class="text-end">
            <div class="form-hint">${t('booking.bookingRef')}</div>
            <div style="font-size:20px;font-weight:700;color:var(--color-primary)">${window.BVUI.escapeHTML(record.ref)}</div>
          </div>
        </div>

        <div class="voucher-meta-grid" style="margin-block:20px">
          <div><div class="form-hint">${t('voucher.package')}</div><strong>${window.BVUI.escapeHTML(record.packageTitle)}</strong></div>
          <div><div class="form-hint">${t('common.state')}</div><strong>${window.BVUI.escapeHTML(record.stateName)}</strong></div>
          <div><div class="form-hint">${t('hero.dateLabel')}</div><strong>${window.BVUI.formatDateIN(record.departureDate)}</strong></div>
          <div><div class="form-hint">${t('common.travelers')}</div><strong>${travelers.adults ?? 2} Adults${travelers.children ? `, ${travelers.children} Children` : ''}</strong></div>
          <div>
            <div class="form-hint">Est. Amount (INR)</div>
            <strong class="currency-amount">${window.BVUI.formatINR(amountINR)}</strong>
            ${displayCurrency !== 'INR' ? `<div class="form-hint">Indicative ${displayCurrency}: ${this.formatCurrencyFromINR(amountINR, displayCurrency)}</div>` : ''}
          </div>
          <div><div class="form-hint">Voucher Status</div>${voucherBadgeHtml}</div>
        </div>

        <div class="flex flex-wrap gap-3 mt-6">
          <a href="my-bookings.html" class="btn btn-primary">${t('booking.viewBookings')}</a>
          <a href="voucher.html?ref=${encodeURIComponent(record.id || record.ref)}${isCancelled ? '&status=cancelled' : ''}" class="btn btn-outline">${t('booking.previewVoucher')}</a>
          <a href="destinations.html" class="btn btn-secondary">${t('common.explore')}</a>
        </div>
      </div>
    `;
  }
};