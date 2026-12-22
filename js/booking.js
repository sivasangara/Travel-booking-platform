/**
 * End-to-End Booking Flow Controller
 * Pages: traveler-details.html → checkout.html → booking-confirmation.html
 * Security: Never writes sensitive PII/cards to LocalStorage. Never fakes confirmed booking status.
 */
window.BVBookingFlow = {
  async getDraftAndPackage() {
    const params = new URLSearchParams(window.location.search);
    let draft = window.BVStorage.getSession('bv_booking_draft', null);
    const pkgId = params.get('packageId') || (draft && draft.packageId) || 'PKG-LA-001';
    const pkg = await window.BVDataService.getPackageById(pkgId);
    if (!draft) {
      const d = new Date();
      d.setDate(d.getDate() + 14);
      draft = {
        packageId: pkgId,
        departureDate: d.toISOString().split('T')[0],
        adults: 2,
        children: 0,
        infants: 0
      };
      window.BVStorage.setSession('bv_booking_draft', draft);
    }
    return { draft, pkg };
  },

  renderSummaryCard(pkg, draft) {
    const t = (k) => window.BVi18n.t(k);
    const est = window.BVDataService.calculateEstimateINR(pkg, draft.adults, draft.children, draft.infants);
    const img = (pkg.images && pkg.images[0]) || 'assets/images/rajasthan.jpg';
    return `
      <div class="panel-card" style="position:sticky;top:calc(var(--header-height) + 16px)">
        <div class="flex gap-3 mb-4">
          <img src="${img}" alt="${window.BVUI.escapeHTML(pkg.title)}" style="width:88px;height:68px;object-fit:cover;border-radius:8px;flex-shrink:0" />
          <div>
            <span class="badge badge-purple" style="font-size:10px;margin-bottom:4px">${window.BVUI.escapeHTML(pkg.stateName)}</span>
            <h4 style="font-size:15px">${window.BVUI.escapeHTML(pkg.title)}</h4>
            <div style="font-size:12px;color:var(--color-text-secondary)">${pkg.durationDays}D / ${pkg.durationNights}N</div>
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
        <hr style="border:none;border-top:1px solid var(--color-border);margin:14px 0" />
        <div class="summary-line">
          <span>${t('booking.basePrice')}</span>
          <span class="currency-amount">${window.BVUI.formatINR(est.baseTotal)}</span>
        </div>
        <div class="summary-line">
          <span>${t('booking.additionalCharges')}</span>
          <span class="currency-amount">${window.BVUI.formatINR(est.serviceFee)}</span>
        </div>
        ${est.discount ? `
          <div class="summary-line" style="color:var(--color-success)">
            <span>${t('booking.discount')}</span>
            <span class="currency-amount">− ${window.BVUI.formatINR(est.discount)}</span>
          </div>` : ''}
        <div class="summary-line">
          <span>${t('booking.taxes')}</span>
          <span class="currency-amount">${window.BVUI.formatINR(est.gst)}</span>
        </div>
        <div class="summary-total">
          <span>${t('booking.finalTotal')}</span>
          <span class="currency-amount">${window.BVUI.formatINR(est.estimatedTotal)}</span>
        </div>
        <p class="form-hint mt-3">${t('booking.authoritativeNote')}</p>
      </div>
    `;
  },

  async initTravelerPage() {
    const { draft, pkg } = await this.getDraftAndPackage();
    const t = (k) => window.BVi18n.t(k);
    if (!pkg) return;

    const progress = document.getElementById('bookingProgressMount');
    if (progress) progress.innerHTML = window.BVComponents.bookingProgress(2);

    const summary = document.getElementById('travelerSummaryMount');
    if (summary) summary.innerHTML = this.renderSummaryCard(pkg, draft);

    // Populate Indian country codes & states
    const ccSel = document.getElementById('travCountryCode');
    if (ccSel) {
      ccSel.innerHTML = window.BV_CONFIG.countryCodes.map((c) => `<option value="${c.code}">${c.label}</option>`).join('');
      ccSel.value = '+91';
    }
    const stSel = document.getElementById('travState');
    if (stSel) {
      stSel.innerHTML = `<option value="">${t('common.state')}</option>` +
        [...window.BV_STATES].sort((a, b) => a.name.localeCompare(b.name))
          .map((s) => `<option value="${s.name}">${s.name}</option>`).join('');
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

      // Transient sessionStorage only — cleared after submission (never persisted to localStorage!)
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
      window.location.href = `checkout.html?packageId=${encodeURIComponent(pkg.id)}`;
    });

    document.getElementById('travBackBtn')?.addEventListener('click', () => {
      window.location.href = `package-details.html?id=${encodeURIComponent(pkg.id)}`;
    });
  },

  async initCheckoutPage() {
    const { draft, pkg } = await this.getDraftAndPackage();
    const t = (k) => window.BVi18n.t(k);
    if (!pkg) return;

    const progress = document.getElementById('bookingProgressMount');
    if (progress) progress.innerHTML = window.BVComponents.bookingProgress(3);

    const summary = document.getElementById('checkoutSummaryMount');
    if (summary) summary.innerHTML = this.renderSummaryCard(pkg, draft);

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
          window.BVStorage.removeSession('bv_booking_draft');
          window.BVStorage.setSession('bv_last_request', res);
          window.location.href = `booking-confirmation.html?ref=${encodeURIComponent(res.reference || ref)}`;
        } catch (apiErr) {
          window.BVUI.toast(apiErr.message || 'Unable to reach booking API.', 'error');
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = t('booking.submitRequest');
          }
        }
        return;
      }

      // Preview Mode: explicitly saves ONLY non-sensitive reference summary with status 'pending_backend_confirmation'
      const savedSummary = window.BVDataService.savePreviewRequest({
        ref,
        packageId: pkg.id,
        packageTitle: pkg.title,
        destinationName: pkg.title.split(' ')[0],
        stateName: pkg.stateName,
        departureDate: draft.departureDate,
        travelers: { adults: draft.adults, children: draft.children, infants: draft.infants },
        estimatedTotalINR: est.estimatedTotal,
        leadName: draft.leadTraveler?.fullName || 'Guest'
      });

      // Clear transient PII session draft immediately
      window.BVStorage.removeSession('bv_booking_draft');
      window.BVStorage.setSession('bv_last_request', savedSummary);
      window.location.href = `booking-confirmation.html?ref=${encodeURIComponent(savedSummary.ref)}`;
    });
  },

  initConfirmationPage() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    const last = window.BVStorage.getSession('bv_last_request', null) ||
      window.BVDataService.getPreviewRequests().find((r) => r.ref === ref) ||
      window.BVDataService.getPreviewRequests()[0];

    const progress = document.getElementById('bookingProgressMount');
    if (progress) progress.innerHTML = window.BVComponents.bookingProgress(4);

    const mount = document.getElementById('confirmationMount');
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);

    if (!last) {
      mount.innerHTML = window.BVComponents.emptyState('No recent reservation request', 'Start by selecting a travel package to submit a reservation request.', t('common.explore'), 'destinations.html');
      return;
    }

    mount.innerHTML = `
      <div class="panel-card" style="max-width:780px;margin-inline:auto">
        <div class="alert alert-warning mb-6">
          ${window.BVUI.icons.info}
          <div>
            <strong>${t('booking.confirmationPending')}</strong> — ${t('booking.confirmationNotice')}
          </div>
        </div>

        <div class="flex items-center justify-between flex-wrap gap-3 mb-6">
          <div>
            <span class="badge badge-warning mb-2">Status: Pending Backend Confirmation</span>
            <h2>${t('booking.confirmationTitle')}</h2>
          </div>
          <div class="text-end">
            <div class="form-hint">${t('booking.bookingRef')}</div>
            <div style="font-size:20px;font-weight:700;color:var(--color-primary)">${window.BVUI.escapeHTML(last.ref)}</div>
          </div>
        </div>

        <div class="voucher-meta-grid" style="margin-block:20px">
          <div><div class="form-hint">${t('voucher.package')}</div><strong>${window.BVUI.escapeHTML(last.packageTitle)}</strong></div>
          <div><div class="form-hint">${t('common.state')}</div><strong>${window.BVUI.escapeHTML(last.stateName)}</strong></div>
          <div><div class="form-hint">${t('hero.dateLabel')}</div><strong>${window.BVUI.formatDateIN(last.departureDate)}</strong></div>
          <div><div class="form-hint">${t('common.travelers')}</div><strong>${last.travelers.adults} Adults${last.travelers.children ? `, ${last.travelers.children} Children` : ''}</strong></div>
          <div><div class="form-hint">Est. Amount (INR)</div><strong class="currency-amount">${window.BVUI.formatINR(last.estimatedTotalINR)}</strong></div>
          <div><div class="form-hint">Voucher Status</div><span class="badge badge-neutral">Preview Only</span></div>
        </div>

        <div class="flex flex-wrap gap-3 mt-6">
          <a href="my-bookings.html" class="btn btn-primary">${t('booking.viewBookings')}</a>
          <a href="voucher.html?ref=${encodeURIComponent(last.ref)}" class="btn btn-outline">${t('booking.previewVoucher')}</a>
          <a href="destinations.html" class="btn btn-secondary">${t('common.explore')}</a>
        </div>
      </div>
    `;
  }
};
