/**
 * Centralized Internationalization Engine (All 22 Scheduled Indian Languages + English)
 * Uses locales/*.json with clean English fallback and automatic RTL handling (Urdu & Kashmiri).
 */
window.BVi18n = {
  currentLang: 'en',
  dictionaries: {},
  fallbackDict: {
    brand: { name: 'BharatVoyage', tagline: 'Pan-India Travel Platform' },
    env: {
      badge: 'Preview Mode',
      notice: 'Displaying illustrative seed catalog data and INR estimates. Connect a live backend API for real-time availability, payments, and confirmed bookings.'
    },
    nav: {
      skip: 'Skip to main content',
      home: 'Home',
      destinations: 'Destinations',
      packages: 'Packages',
      experiences: 'Experiences',
      about: 'About Us',
      contact: 'Contact',
      saved: 'Saved Trips',
      myBookings: 'My Bookings',
      dashboard: 'Dashboard',
      admin: 'Admin Portal',
      login: 'Login',
      register: 'Register',
      logout: 'Logout',
      language: 'Language',
      searchLanguage: 'Search all 22 Indian languages...',
      selectLanguage: 'Choose Your Language',
      languageHint: 'All 22 scheduled Indian languages are supported. Missing strings fall back gracefully to English.',
      openMenu: 'Open navigation menu',
      closeMenu: 'Close navigation menu'
    },
    common: {
      viewAll: 'View All',
      explore: 'Explore',
      viewDetails: 'View Details',
      bookNow: 'Book Now',
      requestBooking: 'Request Reservation',
      continue: 'Continue',
      back: 'Back',
      cancel: 'Cancel',
      confirm: 'Confirm',
      submit: 'Submit',
      save: 'Save',
      saved: 'Saved',
      remove: 'Remove',
      clearFilters: 'Clear All Filters',
      applyFilters: 'Apply Filters',
      filterTitle: 'Filters',
      loading: 'Loading curated travel data...',
      retry: 'Retry',
      print: 'Print Voucher',
      downloadPdf: 'Download PDF (Integration Ready)',
      perPerson: 'per person',
      startingFrom: 'Starting from',
      sampleData: 'Sample Catalog',
      sampleRating: 'Sample rating',
      checkAvailability: 'Verify availability',
      days: 'Days',
      nights: 'Nights',
      adults: 'Adults',
      children: 'Children',
      infants: 'Infants',
      travelers: 'Travelers',
      close: 'Close',
      allRegions: 'All Regions',
      allStates: 'All States & UTs',
      allCategories: 'All Categories',
      allBudgets: 'Any Budget',
      allDurations: 'Any Duration',
      noResultsTitle: 'No matching journeys found',
      noResultsDesc: 'Try adjusting your search keywords, state filter, duration, or INR budget range.'
    },
    hero: {
      eyebrow: 'All 28 States · 8 Union Territories · 22 Languages',
      title: 'Discover the World. Travel Beyond Ordinary.',
      subtitle: 'Explore thoughtfully crafted journeys across every corner of India — from Himalayan peaks to coastal backwaters — with transparent INR pricing and effortless planning.',
      searchLabel: 'Destination, state, or experience',
      searchPlaceholder: 'Try Kashmir, Jaipur, Kerala, Ladakh...',
      dateLabel: 'Departure Date',
      travelersLabel: 'Travelers',
      searchBtn: 'Search Trips',
      statStates: 'States Covered',
      statUTs: 'Union Territories',
      statLanguages: 'Indian Languages',
      statCurrency: 'Transparent Pricing'
    },
    regions: {
      sectionEyebrow: 'Pan-India Discovery',
      sectionTitle: 'Explore Every Region of India',
      sectionSubtitle: 'Browse curated sample destinations across North, South, East, West, Central, Northeast India, and all Union Territories.',
      north: 'North India',
      south: 'South India',
      east: 'East India',
      west: 'West India',
      central: 'Central India',
      northeast: 'Northeast India',
      ut: 'Union Territories'
    },
    footer: {
      destinations: 'Regions',
      company: 'Company',
      support: 'Support',
      newsletter: 'Newsletter',
      terms: 'Terms & Conditions',
      privacy: 'Privacy Policy',
      cancellation: 'Cancellation Policy',
      copyright: '© 2026 BharatVoyage (Editable Placeholder Brand). All rights reserved.'
    }
  },

  getLangMeta(code) {
    return (window.BV_CONFIG.languages || []).find((l) => l.code === code) || window.BV_CONFIG.languages[0];
  },

  async init() {
    const saved = window.BVStorage.get(window.BV_CONFIG.storageKeys.language, 'en');
    const valid = window.BV_CONFIG.languages.some((l) => l.code === saved) ? saved : 'en';
    await this.loadDictionary('en');
    await this.setLanguage(valid, { persist: false });
  },

  async loadDictionary(code) {
    if (this.dictionaries[code]) return this.dictionaries[code];
    try {
      const res = await fetch(`locales/${code}.json`, { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      this.dictionaries[code] = json;
      return json;
    } catch {
      // Graceful fallback if opened via file:// or missing network
      this.dictionaries[code] = code === 'en' ? this.fallbackDict : {};
      return this.dictionaries[code];
    }
  },

  async setLanguage(code, options = { persist: true }) {
    const meta = this.getLangMeta(code);
    await this.loadDictionary('en');
    if (meta.code !== 'en') {
      await this.loadDictionary(meta.code);
    }
    this.currentLang = meta.code;
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir || 'ltr';

    if (options.persist !== false) {
      window.BVStorage.set(window.BV_CONFIG.storageKeys.language, meta.code);
    }

    this.applyTranslations();
    window.dispatchEvent(new CustomEvent('bv:lang-changed', { detail: { lang: meta.code, meta } }));
  },

  getNested(obj, path) {
    if (!obj || !path) return undefined;
    return path.split('.').reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
  },

  t(key, fallback = '') {
    const active = this.dictionaries[this.currentLang];
    const en = this.dictionaries.en || this.fallbackDict;
    const val = this.getNested(active, key);
    if (val !== undefined && val !== '') return val;
    const enVal = this.getNested(en, key);
    if (enVal !== undefined && enVal !== '') return enVal;
    const fbVal = this.getNested(this.fallbackDict, key);
    if (fbVal !== undefined && fbVal !== '') return fbVal;
    return fallback || key;
  },

  applyTranslations(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = this.t(key);
      if (val) el.textContent = val;
    });
    root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = this.t(key);
      if (val) el.setAttribute('placeholder', val);
    });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria');
      const val = this.t(key);
      if (val) el.setAttribute('aria-label', val);
    });
    const activeMeta = this.getLangMeta(this.currentLang);
    document.querySelectorAll('.js-current-lang-label').forEach((el) => {
      el.textContent = activeMeta.native;
    });
  },

  openLanguageModal() {
    let modal = document.getElementById('bvLangModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'bvLangModal';
      modal.className = 'modal-backdrop';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'bvLangModalTitle');
      modal.innerHTML = `
        <div class="modal-dialog">
          <div class="modal-header">
            <div>
              <h3 id="bvLangModalTitle" data-i18n="nav.selectLanguage">${this.t('nav.selectLanguage')}</h3>
              <p class="form-hint mt-1" data-i18n="nav.languageHint">${this.t('nav.languageHint')}</p>
            </div>
            <button type="button" class="header-icon-btn" id="bvLangModalClose" aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <div class="modal-body">
            <label for="bvLangSearch" class="sr-only">${this.t('nav.searchLanguage')}</label>
            <input type="search" id="bvLangSearch" class="form-control" placeholder="${this.t('nav.searchLanguage')}" />
            <div class="lang-grid" id="bvLangGrid"></div>
          </div>
        </div>`;
      document.body.appendChild(modal);

      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('is-open');
      });
      modal.querySelector('#bvLangModalClose').addEventListener('click', () => modal.classList.remove('is-open'));
      modal.querySelector('#bvLangSearch').addEventListener('input', (e) => {
        this.renderLanguageOptions(e.target.value);
      });
    }
    this.renderLanguageOptions('');
    this.applyTranslations(modal);
    modal.classList.add('is-open');
    setTimeout(() => {
      const inp = modal.querySelector('#bvLangSearch');
      if (inp) inp.focus();
    }, 60);
  },

  renderLanguageOptions(search = '') {
    const grid = document.getElementById('bvLangGrid');
    if (!grid) return;
    const q = search.trim().toLowerCase();
    const list = window.BV_CONFIG.languages.filter(
      (l) => !q || l.name.toLowerCase().includes(q) || l.native.toLowerCase().includes(q) || l.code.toLowerCase().includes(q) || l.script.toLowerCase().includes(q)
    );
    grid.innerHTML = list.map((l) => `
      <button type="button" class="lang-option ${l.code === this.currentLang ? 'is-selected' : ''}" data-lang-pick="${l.code}">
        <span class="lang-option-native" lang="${l.code}" dir="${l.dir}">${l.native}</span>
        <span class="lang-option-en">${l.name}</span>
        <span class="lang-option-meta">${l.dir === 'rtl' ? 'RTL · ' : ''}${l.script}</span>
      </button>
    `).join('') || `<p class="text-muted">${this.t('common.noResultsTitle')}</p>`;

    grid.querySelectorAll('[data-lang-pick]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const code = btn.getAttribute('data-lang-pick');
        await this.setLanguage(code);
        document.getElementById('bvLangModal')?.classList.remove('is-open');
        const meta = this.getLangMeta(code);
        window.BVUI?.toast(`${meta.native} (${meta.name})`, 'success');
      });
    });
  }
};
