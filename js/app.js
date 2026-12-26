/**
 * BharatVoyage Master Bootstrapper
 * Initializes i18n, global header/footer, navigation, and page-specific controllers.
 */
window.BVApp = {
  travelers: { adults: 2, children: 0, infants: 0 },

  async start() {
    await window.BVi18n.init();
    window.BVComponents.renderHeader();
    window.BVComponents.renderFooter();
    window.BVNavigation.init();

    const pageId = document.body.getAttribute('data-page');
    await this.routePage(pageId);

    // Re-render shared chrome and translated dynamic views on language switch (without duplicating form listeners)
    window.addEventListener('bv:lang-changed', async () => {
      window.BVComponents.renderHeader();
      window.BVComponents.renderFooter();
      window.BVNavigation.init();
      window.BVi18n.applyTranslations();
      if (pageId === 'home') {
        await this.renderHomeGrids();
      } else if (pageId === 'destinations') {
        window.BVDestinationsPage.populateSelects();
        window.BVDestinationsPage.renderStatesDirectory();
        window.BVDestinationsPage.renderResults();
      } else if (pageId === 'package-details' && window.BVPackagePage.pkg) {
        const root = document.getElementById('packageDetailRoot');
        if (root) {
          window.BVPackagePage.render(root, window.BVPackagePage.pkg);
          window.BVPackagePage.bindInteractions();
          window.BVPackagePage.updateEstimate();
        }
      } else if (pageId === 'voucher') {
        window.BVVoucher.init();
      } else if (pageId === 'my-bookings') {
        window.BVDashboard.initMyBookingsPage();
      } else if (pageId === 'saved-trips') {
        window.BVDashboard.renderSavedGrid('savedTripsMount', window.BVDashboard.getAllSavedItems());
      } else if (pageId === 'booking-confirmation') {
        window.BVBookingFlow.initConfirmationPage();
      }
    });
  },

  async routePage(pageId) {
    switch (pageId) {
      case 'home':
        await this.initHomePage();
        break;
      case 'destinations':
        window.BVDestinationsPage.init();
        break;
      case 'package-details':
        window.BVPackagePage.init();
        break;
      case 'traveler-details':
        window.BVBookingFlow.initTravelerPage();
        break;
      case 'checkout':
        window.BVBookingFlow.initCheckoutPage();
        break;
      case 'booking-confirmation':
        window.BVBookingFlow.initConfirmationPage();
        break;
      case 'dashboard':
        window.BVDashboard.initDashboard();
        break;
      case 'my-bookings':
        window.BVDashboard.initMyBookingsPage();
        break;
      case 'saved-trips':
        window.BVDashboard.initSavedPage();
        break;
      case 'cancellation':
        window.BVDashboard.initCancellationPage();
        break;
      case 'voucher':
        window.BVVoucher.init();
        break;
      case 'login':
        window.BVAuth.initLogin();
        break;
      case 'register':
        window.BVAuth.initRegister();
        break;
      case 'experiences':
        this.initExperiencesPage();
        break;
      case 'contact':
        this.initContactPage();
        break;
      case 'admin':
        window.BVAdmin.init();
        break;
      default:
        break;
    }
  },

  async initHomePage() {
    const t = (k) => window.BVi18n.t(k);

    const dateInput = document.getElementById('heroDate');
    const returnInput = document.getElementById('heroReturnDate');
    const today = new Date().toISOString().split('T')[0];
    if (dateInput) {
      dateInput.min = today;
      if (!dateInput.value) {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        dateInput.value = d.toISOString().split('T')[0];
      }
    }
    if (returnInput) {
      returnInput.min = dateInput?.value || today;
    }
    dateInput?.addEventListener('change', () => {
      if (returnInput) {
        returnInput.min = dateInput.value || today;
        if (returnInput.value && returnInput.value < dateInput.value) returnInput.value = dateInput.value;
      }
    });

    const travBtn = document.getElementById('heroTravelerTrigger');
    const travPop = document.getElementById('heroTravelerPopover');
    const updateTravLabel = () => {
      const total = this.travelers.adults + this.travelers.children + this.travelers.infants;
      if (travBtn) travBtn.textContent = `${total} ${t('common.travelers')} (${this.travelers.adults}A${this.travelers.children ? ` ${this.travelers.children}C` : ''})`;
      const a = document.getElementById('heroAdultsVal');
      const c = document.getElementById('heroChildrenVal');
      const i = document.getElementById('heroInfantsVal');
      if (a) a.textContent = this.travelers.adults;
      if (c) c.textContent = this.travelers.children;
      if (i) i.textContent = this.travelers.infants;
    };
    updateTravLabel();

    travBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      travPop?.classList.toggle('is-open');
    });
    document.addEventListener('click', (e) => {
      if (travPop && !travPop.contains(e.target) && e.target !== travBtn) {
        travPop.classList.remove('is-open');
      }
    });
    document.querySelectorAll('[data-hero-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-hero-step');
        const delta = Number(btn.getAttribute('data-delta'));
        const total = this.travelers.adults + this.travelers.children + this.travelers.infants;
        if (delta > 0 && total >= 12) {
          window.BVUI.toast(t('validation.maxTravelers'), 'warning');
          return;
        }
        if (key === 'adults') this.travelers.adults = Math.max(1, this.travelers.adults + delta);
        else this.travelers[key] = Math.max(0, this.travelers[key] + delta);
        updateTravLabel();
      });
    });

    window.BVNavigation.wireSearchAutocomplete('heroSearchInput', 'heroSuggestList');

    document.getElementById('heroSearchForm')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = document.getElementById('heroSearchInput')?.value.trim() || '';
      const date = dateInput?.value || '';
      if (date && !window.BVValidate.isFutureOrToday(date)) {
        window.BVUI.toast(t('validation.pastDate'), 'error');
        return;
      }
      window.BVStorage.set(window.BV_CONFIG.storageKeys.searchPrefs, {
        date,
        adults: this.travelers.adults,
        children: this.travelers.children,
        infants: this.travelers.infants
      });
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (date) params.set('date', date);
      window.location.href = `destinations.html?${params.toString()}`;
    });

    await this.renderHomeGrids();

    document.getElementById('homeNewsletterForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inp = document.getElementById('homeNewsletterEmail');
      const email = inp?.value.trim() || '';
      if (!email || !window.BVValidate.isEmail(email)) {
        window.BVUI.toast(t('validation.email'), 'error');
        return;
      }

      if (!window.BVDataService?.isMock?.() && window.BV_CONFIG?.endpoints?.newsletter) {
        try {
          await window.BVApi.subscribeNewsletter(email);
          inp.value = '';
          window.BVUI.toast(t('home.newsletterSuccess'), 'success');
        } catch (err) {
          window.BVUI.toast(err.message || 'Could not subscribe right now.', 'error');
        }
        return;
      }

      inp.value = '';
      window.BVUI.toast(t('home.newsletterSuccess'), 'success');
    });
  },

  async renderHomeGrids() {
    const t = (k) => window.BVi18n.t(k);

    let destinations = window.BV_DESTINATIONS || [];
    let packages = window.BV_PACKAGES || [];

    if (!window.BVDataService?.isMock?.()) {
      try {
        const [destRes, pkgRes] = await Promise.all([
          window.BVDataService.getDestinations({ limit: 100 }),
          window.BVDataService.getPackages({ limit: 100 })
        ]);
        destinations = destRes?.items || destRes?.data || destinations;
        packages = pkgRes?.items || pkgRes?.data || packages;
      } catch (err) {
        window.BVUI?.toast?.(err.message || 'Failed to load homepage catalog.', 'error');
      }
    }

    const regMount = document.getElementById('homeRegionsGrid');
    if (regMount) {
      regMount.innerHTML = window.BV_CONFIG.regions.map((r) => {
        const count = destinations.filter((d) => d.region === r.id).length;
        return `
          <a href="destinations.html?region=${r.id}" class="region-tile">
            <span class="region-tile-icon">${window.BVUI.icons[r.icon] || window.BVUI.icons.compass}</span>
            <span class="region-tile-name">${t(r.labelKey)}</span>
            <span class="region-tile-count">${count} places</span>
          </a>
        `;
      }).join('');
    }

    const popMount = document.getElementById('homePopularGrid');
    if (popMount) {
      const pop = destinations.filter((d) => d.popular).slice(0, 6);
      popMount.innerHTML = pop.map((d) => window.BVComponents.destinationCard(d)).join('');
    }

    const featMount = document.getElementById('homeFeaturedGrid');
    if (featMount) {
      const feat = packages.filter((p) => p.featured).slice(0, 6);
      featMount.innerHTML = feat.map((p) => window.BVComponents.packageCard(p)).join('');
    }

    const trendMount = document.getElementById('homeTrendingGrid');
    if (trendMount) {
      const trend = destinations.filter((d) => d.trending).slice(0, 4);
      trendMount.innerHTML = trend.map((d) => window.BVComponents.destinationCard(d)).join('');
    }
  },

  initExperiencesPage() {
    const mount = document.getElementById('experiencesResultsGrid');
    const chips = document.querySelectorAll('[data-exp-cat]');
    const render = async (cat = 'all') => {
      if (!mount) return;
      const res = await window.BVDataService.getPackages({ category: cat });
      const items = res?.items || res?.data || [];
      mount.innerHTML = items.length
        ? items.map((p) => window.BVComponents.packageCard(p)).join('')
        : window.BVComponents.emptyState('No packages in this experience yet', 'Try another travel category.');
    };
    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        chips.forEach((c) => c.classList.toggle('is-active', c === chip));
        render(chip.getAttribute('data-exp-cat'));
      });
    });
    render('all');
  },

  initContactPage() {
    const form = document.getElementById('contactForm');
    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      window.BVValidate.clearFormErrors(form);
      const name = document.getElementById('cntName');
      const email = document.getElementById('cntEmail');
      const msg = document.getElementById('cntMessage');
      let ok = true;
      if (!name.value.trim()) { window.BVValidate.setFieldError(name, window.BVi18n.t('validation.required')); ok = false; }
      if (!window.BVValidate.isEmail(email.value)) { window.BVValidate.setFieldError(email, window.BVi18n.t('validation.email')); ok = false; }
      if (!msg.value.trim() || msg.value.trim().length < 10) { window.BVValidate.setFieldError(msg, 'Please write at least 10 characters.'); ok = false; }
      if (!ok) return;

      if (!window.BVDataService?.isMock?.() && window.BV_CONFIG?.endpoints?.contact) {
        try {
          await window.BVApi.request(window.BV_CONFIG.endpoints.contact, {
            method: 'POST',
            body: JSON.stringify({
              name: name.value.trim(),
              email: email.value.trim(),
              message: msg.value.trim()
            })
          });
          form.reset();
          window.BVUI.toast('Inquiry sent successfully.', 'success');
        } catch (err) {
          window.BVUI.toast(err.message || 'Could not send inquiry.', 'error');
        }
        return;
      }

      form.reset();
      window.BVUI.toast('Inquiry captured in preview mode (backend email endpoint ready).', 'success');
    });
  }
};

document.addEventListener('DOMContentLoaded', () => {
  window.BVApp.start();
});