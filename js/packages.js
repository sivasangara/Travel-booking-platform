/**
 * Travel Package Details Controller
 * Gallery, Tabs, Itinerary, FAQs, Departure Date Picker, Traveler Counters & Booking Panel.
 */
window.BVPackagePage = {
  pkg: null,
  bookingState: {
    departureDate: '',
    adults: 2,
    children: 0,
    infants: 0
  },

  async init() {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('id') || 'PKG-LA-001';
    const root = document.getElementById('packageDetailRoot');
    if (!root) return;

    const lastSearch = window.BVStorage.get(window.BV_CONFIG.storageKeys.searchPrefs, {});
    this.bookingState.adults = Math.max(1, Number(params.get('adults') || lastSearch.adults || 2));
    this.bookingState.children = Math.max(0, Number(params.get('children') || lastSearch.children || 0));
    this.bookingState.infants = Math.max(0, Number(params.get('infants') || lastSearch.infants || 0));
    this.bookingState.departureDate = params.get('date') || lastSearch.date || this.defaultFutureDate(14);

    try {
      const pkg = await window.BVDataService.getPackageById(id);
      if (!pkg) {
        root.innerHTML = window.BVComponents.emptyState('Package not found', 'This package ID could not be located in our catalog.', 'Browse All Packages', 'destinations.html');
        return;
      }
      this.pkg = pkg;
      document.title = `${pkg.title} — BharatVoyage`;
      this.render(root, pkg);
      this.bindInteractions();
      this.updateEstimate();
    } catch {
      root.innerHTML = window.BVComponents.errorState('pkgRetryBtn');
      document.getElementById('pkgRetryBtn')?.addEventListener('click', () => this.init());
    }
  },

  defaultFutureDate(daysAhead = 14) {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    return d.toISOString().split('T')[0];
  },

  render(root, pkg) {
    const t = (k) => window.BVi18n.t(k);
    const imgs = pkg.images && pkg.images.length ? pkg.images : ['assets/images/rajasthan.jpg'];
    const saved = window.BVStorage.isSaved(pkg.id);
    const minDate = new Date().toISOString().split('T')[0];

    root.innerHTML = `
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="index.html">${t('nav.home')}</a>
        <span class="breadcrumb-sep">/</span>
        <a href="destinations.html?region=${pkg.region}">${t(`regions.${pkg.region}`)}</a>
        <span class="breadcrumb-sep">/</span>
        <span>${window.BVUI.escapeHTML(pkg.title)}</span>
      </nav>

      <div class="flex items-center justify-between flex-wrap gap-4 mb-6">
        <div>
          <div class="flex items-center gap-2 flex-wrap mb-2">
            <span class="badge badge-purple">${window.BVUI.formatCategoryLabel(pkg.category)}</span>
            <span class="badge badge-primary">${pkg.durationDays} ${t('common.days')} / ${pkg.durationNights} ${t('common.nights')}</span>
            <span class="badge badge-warning">${t('common.sampleData')} · ${t('common.checkAvailability')}</span>
          </div>
          <h1>${window.BVUI.escapeHTML(pkg.title)}</h1>
          <p class="mt-2 flex items-center gap-2">
            ${window.BVUI.icons.mapPin} <strong>${window.BVUI.escapeHTML(pkg.stateName)}</strong> · ${window.BVUI.icons.star} ${pkg.sampleRating || 4.8} (${t('common.sampleRating')})
          </p>
        </div>
        <button type="button" class="btn btn-secondary" data-fav-id="${pkg.id}">
          ${saved ? window.BVUI.icons.heartFill : window.BVUI.icons.heart}
          <span>${saved ? t('common.saved') : t('common.save')}</span>
        </button>
      </div>

      <div class="detail-gallery">
        <div class="detail-gallery-main">
          <img src="${imgs[0]}" alt="${window.BVUI.escapeHTML(pkg.title)}" id="pkgMainImage" />
        </div>
        <div class="detail-gallery-side">
          ${(imgs.slice(1, 3).length ? imgs.slice(1, 3) : [imgs[0], imgs[0]]).map((src, i) => `
            <div class="detail-gallery-thumb">
              <img src="${src}" alt="${window.BVUI.escapeHTML(pkg.title)} view ${i + 2}" class="js-pkg-thumb" data-src="${src}" loading="lazy" />
            </div>
          `).join('')}
        </div>
      </div>

      <div class="detail-layout">
        <div>
          <div class="tabs-nav" role="tablist">
            <button type="button" class="tab-btn is-active" data-tab="overview" role="tab">${t('packageDetail.overview')}</button>
            <button type="button" class="tab-btn" data-tab="itinerary" role="tab">${t('packageDetail.itinerary')}</button>
            <button type="button" class="tab-btn" data-tab="stay" role="tab">${t('packageDetail.stayTransport')}</button>
            <button type="button" class="tab-btn" data-tab="inclusions" role="tab">${t('packageDetail.inclusions')}</button>
            <button type="button" class="tab-btn" data-tab="policy" role="tab">${t('packageDetail.infoPolicy')}</button>
          </div>

          <section class="tab-panel is-active" data-panel="overview">
            <div class="panel-card">
              <h2 class="mb-4">${t('packageDetail.overview')}</h2>
              <p style="font-size:15px;line-height:1.75">${window.BVUI.escapeHTML(pkg.description)}</p>
              <div class="alert alert-info mt-6">
                ${window.BVUI.icons.info}
                <div>
                  <strong>${t('common.checkAvailability')}:</strong> ${window.BVUI.escapeHTML(pkg.departureNote)} ${window.BVUI.escapeHTML(pkg.capacityNote)}
                </div>
              </div>
            </div>

            <div class="panel-card">
              <h3 class="mb-4">${t('packageDetail.itinerary')}</h3>
              ${(pkg.itinerary || []).map((step) => `
                <div class="itinerary-item">
                  <div class="day-badge">${t('packageDetail.day')} ${step.day}</div>
                  <div>
                    <h4>${window.BVUI.escapeHTML(step.title)}</h4>
                    <p class="mt-1">${window.BVUI.escapeHTML(step.detail)}</p>
                  </div>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="tab-panel" data-panel="itinerary">
            <div class="panel-card">
              <h2 class="mb-4">${t('packageDetail.itinerary')}</h2>
              ${(pkg.itinerary || []).map((step) => `
                <div class="itinerary-item">
                  <div class="day-badge">${t('packageDetail.day')} ${step.day}</div>
                  <div>
                    <h4>${window.BVUI.escapeHTML(step.title)}</h4>
                    <p class="mt-1">${window.BVUI.escapeHTML(step.detail)}</p>
                  </div>
                </div>
              `).join('')}
            </div>
          </section>

          <section class="tab-panel" data-panel="stay">
            <div class="panel-card">
              <h3 class="mb-2">${t('packageDetail.accommodation')}</h3>
              <p>${window.BVUI.escapeHTML(pkg.accommodation)}</p>
              <hr style="border:none;border-top:1px solid var(--color-border);margin:20px 0" />
              <h3 class="mb-2">${t('packageDetail.transportation')}</h3>
              <p>${window.BVUI.escapeHTML(pkg.transportation)}</p>
            </div>
          </section>

          <section class="tab-panel" data-panel="inclusions">
            <div class="panel-card">
              <div class="inclusion-grid">
                <div>
                  <h3 class="mb-3" style="color:var(--color-success)">${t('packageDetail.included')}</h3>
                  <ul class="inclusion-list">
                    ${(pkg.included || []).map((item) => `<li>${window.BVUI.icons.check} <span>${window.BVUI.escapeHTML(item)}</span></li>`).join('')}
                  </ul>
                </div>
                <div>
                  <h3 class="mb-3" style="color:var(--color-error)">${t('packageDetail.excluded')}</h3>
                  <ul class="inclusion-list">
                    ${(pkg.excluded || []).map((item) => `<li>${window.BVUI.icons.cross} <span>${window.BVUI.escapeHTML(item)}</span></li>`).join('')}
                  </ul>
                </div>
              </div>
            </div>
          </section>

          <section class="tab-panel" data-panel="policy">
            <div class="panel-card">
              <h3 class="mb-3">${t('packageDetail.cancellationPolicy')}</h3>
              <ul class="inclusion-list mb-6">
                <li>${window.BVUI.icons.info} <span>${t('cancellation.policy1')}</span></li>
                <li>${window.BVUI.icons.info} <span>${t('cancellation.policy2')}</span></li>
                <li>${window.BVUI.icons.info} <span>${t('cancellation.policy3')}</span></li>
              </ul>
              <h3 class="mb-3">${t('packageDetail.faqs')}</h3>
              <div class="accordion">
                ${(pkg.faqs && pkg.faqs.length ? pkg.faqs : [
                  { q: 'Are live departure seats confirmed instantly?', a: 'No. In preview mode, all requests are submitted as pending backend verification.' },
                  { q: 'Are all prices displayed in Indian Rupees?', a: 'Yes, every estimate uses INR (₹) with Indian numeral grouping.' }
                ]).map((f) => `
                  <div class="accordion-item">
                    <button type="button" class="accordion-trigger">
                      <span>${window.BVUI.escapeHTML(f.q)}</span>
                      <span class="accordion-icon">${window.BVUI.icons.chevronDown}</span>
                    </button>
                    <div class="accordion-content">${window.BVUI.escapeHTML(f.a)}</div>
                  </div>
                `).join('')}
              </div>
            </div>
          </section>
        </div>

        <aside class="booking-panel" aria-label="Booking Summary Panel">
          <div class="price-block mb-4">
            <span class="price-label">${t('common.startingFrom')}</span>
            <span class="price-amount" style="font-size:28px">${window.BVUI.formatINR(pkg.priceINR)}</span>
            <span class="price-unit">${t('common.perPerson')} · ${t('common.sampleData')}</span>
          </div>

          <div class="form-group mb-4">
            <label for="pkgDepartureDate" class="form-label">${t('packageDetail.selectDeparture')}</label>
            <input type="date" id="pkgDepartureDate" class="form-control" min="${minDate}" value="${this.bookingState.departureDate}" />
            <span class="form-error" id="pkgDateError"></span>
          </div>

          <div class="traveler-row">
            <div>
              <strong style="font-size:14px">${t('common.adults')}</strong>
              <div class="form-hint">12+ yrs</div>
            </div>
            <div class="stepper">
              <button type="button" class="stepper-btn" data-step="adults" data-delta="-1" aria-label="Decrease adults">−</button>
              <span class="stepper-val" id="cntAdults">${this.bookingState.adults}</span>
              <button type="button" class="stepper-btn" data-step="adults" data-delta="1" aria-label="Increase adults">+</button>
            </div>
          </div>

          <div class="traveler-row">
            <div>
              <strong style="font-size:14px">${t('common.children')}</strong>
              <div class="form-hint">2–11 yrs (65% est.)</div>
            </div>
            <div class="stepper">
              <button type="button" class="stepper-btn" data-step="children" data-delta="-1" aria-label="Decrease children">−</button>
              <span class="stepper-val" id="cntChildren">${this.bookingState.children}</span>
              <button type="button" class="stepper-btn" data-step="children" data-delta="1" aria-label="Increase children">+</button>
            </div>
          </div>

          <div class="traveler-row">
            <div>
              <strong style="font-size:14px">${t('common.infants')}</strong>
              <div class="form-hint">0–2 yrs</div>
            </div>
            <div class="stepper">
              <button type="button" class="stepper-btn" data-step="infants" data-delta="-1" aria-label="Decrease infants">−</button>
              <span class="stepper-val" id="cntInfants">${this.bookingState.infants}</span>
              <button type="button" class="stepper-btn" data-step="infants" data-delta="1" aria-label="Increase infants">+</button>
            </div>
          </div>

          <div style="background:var(--color-bg);padding:14px;border-radius:10px;margin:16px 0">
            <div class="summary-line">
              <span>${t('packageDetail.estimateTotal')}</span>
              <strong class="currency-amount" id="pkgEstBase">₹0</strong>
            </div>
            <div class="summary-line" style="font-size:12px;color:var(--color-text-secondary)">
              <span>+ GST (5% est.) & fees</span>
              <span class="currency-amount" id="pkgEstTax">₹0</span>
            </div>
            <div class="summary-total" style="font-size:17px">
              <span>Total Est.</span>
              <span class="currency-amount" id="pkgEstGrand">₹0</span>
            </div>
          </div>

          <p class="form-hint mb-4">${t('packageDetail.estimateDisclaimer')}</p>

          <button type="button" class="btn btn-primary btn-lg btn-block" id="pkgProceedBtn">${t('packageDetail.proceedToTravelers')}</button>
        </aside>
      </div>
    `;
  },

  bindInteractions() {
    // Gallery thumbnails
    document.querySelectorAll('.js-pkg-thumb').forEach((img) => {
      img.addEventListener('click', () => {
        const main = document.getElementById('pkgMainImage');
        if (main) main.src = img.getAttribute('data-src');
      });
    });

    // Tabs
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('is-active', p.getAttribute('data-panel') === target));
      });
    });

    // Accordion
    document.querySelectorAll('.accordion-trigger').forEach((trig) => {
      trig.addEventListener('click', () => {
        trig.closest('.accordion-item')?.classList.toggle('is-open');
      });
    });

    // Departure date validation
    document.getElementById('pkgDepartureDate')?.addEventListener('change', (e) => {
      const err = document.getElementById('pkgDateError');
      if (!window.BVValidate.isFutureOrToday(e.target.value)) {
        if (err) err.textContent = window.BVi18n.t('validation.pastDate');
        return;
      }
      if (err) err.textContent = '';
      this.bookingState.departureDate = e.target.value;
    });

    // Traveler steppers
    document.querySelectorAll('[data-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.getAttribute('data-step');
        const delta = Number(btn.getAttribute('data-delta'));
        const total = this.bookingState.adults + this.bookingState.children + this.bookingState.infants;
        if (delta > 0 && total >= 12) {
          window.BVUI.toast(window.BVi18n.t('validation.maxTravelers'), 'warning');
          return;
        }
        if (field === 'adults') {
          this.bookingState.adults = Math.max(1, this.bookingState.adults + delta);
        } else {
          this.bookingState[field] = Math.max(0, this.bookingState[field] + delta);
        }
        document.getElementById('cntAdults').textContent = this.bookingState.adults;
        document.getElementById('cntChildren').textContent = this.bookingState.children;
        document.getElementById('cntInfants').textContent = this.bookingState.infants;
        this.updateEstimate();
      });
    });

    // Continue to Traveler Details
    document.getElementById('pkgProceedBtn')?.addEventListener('click', () => {
      const dateInput = document.getElementById('pkgDepartureDate');
      if (!window.BVValidate.isFutureOrToday(dateInput?.value)) {
        document.getElementById('pkgDateError').textContent = window.BVi18n.t('validation.pastDate');
        dateInput?.focus();
        return;
      }
      this.bookingState.departureDate = dateInput.value;
      const draft = {
        packageId: this.pkg.id,
        departureDate: this.bookingState.departureDate,
        adults: this.bookingState.adults,
        children: this.bookingState.children,
        infants: this.bookingState.infants
      };
      window.BVStorage.setSession('bv_booking_draft', draft);
      window.location.href = `traveler-details.html?packageId=${encodeURIComponent(this.pkg.id)}`;
    });
  },

  updateEstimate() {
    if (!this.pkg) return;
    const est = window.BVDataService.calculateEstimateINR(
      this.pkg,
      this.bookingState.adults,
      this.bookingState.children,
      this.bookingState.infants
    );
    const baseEl = document.getElementById('pkgEstBase');
    const taxEl = document.getElementById('pkgEstTax');
    const grandEl = document.getElementById('pkgEstGrand');
    if (baseEl) baseEl.textContent = window.BVUI.formatINR(est.baseTotal);
    if (taxEl) taxEl.textContent = window.BVUI.formatINR(est.gst + est.serviceFee - est.discount);
    if (grandEl) grandEl.textContent = window.BVUI.formatINR(est.estimatedTotal);
  }
};
