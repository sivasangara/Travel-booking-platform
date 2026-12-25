/**
 * Pan-India Destinations & Packages Catalog Controller
 */
window.BVDestinationsPage = {
  state: {
    query: '',
    region: 'all',
    state: 'all',
    category: 'all',
    type: 'all',
    budget: 'all',
    duration: 'all',
    sort: 'popular',
    page: 1,
    perPage: 9,
    view: 'packages', // 'packages' or 'destinations'
    dbPackages: null,
    dbDestinations: null,
  },

  async init() {
    const params = new URLSearchParams(window.location.search);
    this.state.query = params.get('q') || '';
    this.state.region = params.get('region') || 'all';
    this.state.state = params.get('state') || 'all';
    this.state.category = params.get('category') || 'all';
    this.state.type = params.get('type') || 'all';
    this.state.budget = params.get('budget') || 'all';
    this.state.duration = params.get('duration') || 'all';
    this.state.sort = params.get('sort') || 'popular';
    this.state.view = params.get('view') === 'destinations' ? 'destinations' : 'packages';

    await this.loadCatalogFromApi();
    this.populateSelects();
    this.bindControls();
    this.renderStatesDirectory();
    await this.renderResults();
  },

  normalizeRegionId(region) {
    const r = String(region || '').trim().toLowerCase();
    if (!r) return 'north';
    if (r.includes('union')) return 'ut';
    if (r.includes('north-east') || r.includes('northeast')) return 'northeast';
    if (r.includes('north')) return 'north';
    if (r.includes('south')) return 'south';
    if (r.includes('east')) return 'east';
    if (r.includes('west')) return 'west';
    if (r.includes('central')) return 'central';
    return r;
  },

  matchStateCode(stateName) {
    const needle = String(stateName || '').trim().toLowerCase();
    if (!needle) return '';
    const states = window.BV_STATES || [];
    const exact = states.find(
      (s) => s.code.toLowerCase() === needle || s.name.toLowerCase() === needle
    );
    if (exact) return exact.code;
    const partial = states.find((s) => s.name.toLowerCase().includes(needle));
    return partial ? partial.code : '';
  },

  normalizePackage(raw) {
    const stateLabel = raw.stateName || raw.destination || raw.state || 'India';
    const price = Number(raw.priceINR ?? raw.basePricePerTraveler ?? raw.startingPrice ?? 0);
    return {
      ...raw,
      id: raw.id || String(raw._id || ''),
      title: raw.title || raw.name || 'Travel Package',
      stateName: stateLabel,
      stateCode: raw.stateCode || this.matchStateCode(stateLabel),
      region: this.normalizeRegionId(raw.region),
      category: String(raw.category || 'heritage').toLowerCase(),
      durationDays: Number(raw.durationDays ?? 5),
      durationNights: Number(raw.durationNights ?? 4),
      priceINR: price,
      startingPrice: Number(raw.startingPrice ?? price),
      image: raw.image || 'assets/images/ladakh.jpg',
      summary: raw.summary || '',
    };
  },

  normalizeDestination(raw) {
    const stateLabel = raw.stateName || raw.state || 'India';
    const price = Number(raw.startingPrice ?? raw.priceINR ?? raw.basePricePerTraveler ?? 0);
    return {
      ...raw,
      id: raw.id || String(raw._id || ''),
      name: raw.name || raw.title || 'Destination',
      stateName: stateLabel,
      stateCode: raw.stateCode || this.matchStateCode(stateLabel),
      region: this.normalizeRegionId(raw.region),
      category: String(raw.category || 'heritage').toLowerCase(),
      durationDays: Number(raw.durationDays ?? 4),
      startingPrice: price,
      image: raw.image || 'assets/images/rajasthan.jpg',
      summary: raw.summary || '',
    };
  },

  mergeWithSeeds(dbItems, seedItems, normalizer, keyFn) {
    const normalizedDb = (Array.isArray(dbItems) ? dbItems : []).map(normalizer);
    const normalizedSeeds = (Array.isArray(seedItems) ? seedItems : []).map(normalizer);
    const seen = new Set(normalizedDb.map((item) => String(keyFn(item) || '').toLowerCase()).filter(Boolean));
    const extras = normalizedSeeds.filter((item) => {
      const k = String(keyFn(item) || '').toLowerCase();
      return !k || !seen.has(k);
    });
    return [...normalizedDb, ...extras];
  },

  async loadCatalogFromApi() {
    const baseUrl = window.BV_CONFIG?.apiBaseUrl || '/api';

    try {
      const res = await fetch(`${baseUrl}/packages`);
      if (res.ok) {
        const data = await res.json();
        this.state.dbPackages = data.packages || data.data || [];
      }
    } catch {
      this.state.dbPackages = null;
    }

    try {
      const res = await fetch(`${baseUrl}/destinations`);
      if (res.ok) {
        const data = await res.json();
        this.state.dbDestinations = data.destinations || data.data || [];
      }
    } catch {
      this.state.dbDestinations = null;
    }
  },

  getAllPackages() {
    const seeds = window.BV_PACKAGES || [];
    if (Array.isArray(this.state.dbPackages)) {
      return this.mergeWithSeeds(
        this.state.dbPackages,
        seeds,
        (p) => this.normalizePackage(p),
        (p) => p.id || p.title
      );
    }
    return seeds.map((p) => this.normalizePackage(p));
  },

  getAllDestinations() {
    const seeds = window.BV_DESTINATIONS || [];
    if (Array.isArray(this.state.dbDestinations)) {
      return this.mergeWithSeeds(
        this.state.dbDestinations,
        seeds,
        (d) => this.normalizeDestination(d),
        (d) => d.id || d.name
      );
    }
    return seeds.map((d) => this.normalizeDestination(d));
  },

  applyClientFilters(items, isDestView) {
    const q = (this.state.query || '').trim().toLowerCase();
    let list = [...items];

    if (q) {
      list = list.filter((item) =>
        [item.title, item.name, item.stateName, item.region, item.category, item.summary]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      );
    }
    if (this.state.region !== 'all') {
      const targetRegion = this.normalizeRegionId(this.state.region);
      list = list.filter((item) => this.normalizeRegionId(item.region) === targetRegion);
    }
    if (this.state.state !== 'all') {
      const targetState = String(this.state.state).toLowerCase();
      list = list.filter(
        (item) =>
          String(item.stateCode || '').toLowerCase() === targetState ||
          String(item.stateName || '').toLowerCase() === targetState
      );
    }
    if (this.state.category !== 'all') {
      const targetCat = String(this.state.category).toLowerCase();
      list = list.filter((item) => String(item.category || '').toLowerCase() === targetCat);
    }
    if (this.state.budget !== 'all') {
      const b = window.BV_CONFIG?.budgetRanges?.find((x) => x.id === this.state.budget);
      if (b) {
        list = list.filter((item) => {
          const price = isDestView ? item.startingPrice : item.priceINR;
          return price >= b.min && price <= b.max;
        });
      }
    }
    if (this.state.duration !== 'all') {
      const dur = window.BV_CONFIG?.durationRanges?.find((x) => x.id === this.state.duration);
      if (dur) {
        list = list.filter((item) => item.durationDays >= dur.min && item.durationDays <= dur.max);
      }
    }

    if (this.state.sort === 'price-asc') {
      list.sort((a, b) => (isDestView ? a.startingPrice - b.startingPrice : a.priceINR - b.priceINR));
    } else if (this.state.sort === 'price-desc') {
      list.sort((a, b) => (isDestView ? b.startingPrice - a.startingPrice : b.priceINR - a.priceINR));
    } else if (this.state.sort === 'duration') {
      list.sort((a, b) => (a.durationDays || 0) - (b.durationDays || 0));
    }

    return list;
  },

  populateSelects() {
    const t = (k) => window.BVi18n.t(k);
    const regionSel = document.getElementById('catRegion');
    const stateSel = document.getElementById('catState');
    const categorySel = document.getElementById('catCategory');
    const budgetSel = document.getElementById('catBudget');
    const durationSel = document.getElementById('catDuration');
    const searchInput = document.getElementById('catSearch');

    if (searchInput) searchInput.value = this.state.query;

    if (regionSel) {
      regionSel.innerHTML = `<option value="all">${t('common.allRegions')}</option>` +
        window.BV_CONFIG.regions.map((r) => `<option value="${r.id}">${t(r.labelKey)}</option>`).join('');
      regionSel.value = this.state.region;
    }

    if (stateSel) {
      const states = [...window.BV_STATES].sort((a, b) => a.name.localeCompare(b.name));
      stateSel.innerHTML = `<option value="all">${t('common.allStates')}</option>` +
        states.map((s) => `<option value="${s.code}">${s.name}${s.type === 'ut' ? ' (UT)' : ''}</option>`).join('');
      stateSel.value = this.state.state;
    }

    if (categorySel) {
      categorySel.innerHTML = `<option value="all">${t('common.allCategories')}</option>` +
        window.BV_CONFIG.categories.map((c) => `<option value="${c}">${window.BVUI.formatCategoryLabel(c)}</option>`).join('');
      categorySel.value = this.state.category;
    }

    if (budgetSel) {
      budgetSel.innerHTML = `<option value="all">${t('common.allBudgets')}</option>` +
        window.BV_CONFIG.budgetRanges.map((b) => `<option value="${b.id}">${t(b.labelKey)}</option>`).join('');
      budgetSel.value = this.state.budget;
    }

    if (durationSel) {
      durationSel.innerHTML = `<option value="all">${t('common.allDurations')}</option>` +
        window.BV_CONFIG.durationRanges.map((d) => `<option value="${d.id}">${t(d.labelKey)}</option>`).join('');
      durationSel.value = this.state.duration;
    }

    const sortSel = document.getElementById('catSort');
    if (sortSel) sortSel.value = this.state.sort;

    this.syncRegionChips();
    this.syncViewTabs();
  },

  syncRegionChips() {
    document.querySelectorAll('[data-region-chip]').forEach((chip) => {
      chip.classList.toggle('is-active', chip.getAttribute('data-region-chip') === this.state.region);
    });
  },

  syncViewTabs() {
    document.querySelectorAll('[data-view-toggle]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.getAttribute('data-view-toggle') === this.state.view);
    });
  },

  bindControls() {
    const triggerFilter = () => {
      this.state.page = 1;
      this.syncRegionChips();
      this.renderResults();
    };

    document.getElementById('catSearch')?.addEventListener('input', (e) => {
      this.state.query = e.target.value;
      triggerFilter();
    });
    document.getElementById('catRegion')?.addEventListener('change', (e) => {
      this.state.region = e.target.value;
      triggerFilter();
    });
    document.getElementById('catState')?.addEventListener('change', (e) => {
      this.state.state = e.target.value;
      triggerFilter();
    });
    document.getElementById('catCategory')?.addEventListener('change', (e) => {
      this.state.category = e.target.value;
      triggerFilter();
    });
    document.getElementById('catType')?.addEventListener('change', (e) => {
      this.state.type = e.target.value;
      triggerFilter();
    });
    document.getElementById('catBudget')?.addEventListener('change', (e) => {
      this.state.budget = e.target.value;
      triggerFilter();
    });
    document.getElementById('catDuration')?.addEventListener('change', (e) => {
      this.state.duration = e.target.value;
      triggerFilter();
    });
    document.getElementById('catSort')?.addEventListener('change', (e) => {
      this.state.sort = e.target.value;
      triggerFilter();
    });

    document.querySelectorAll('[data-region-chip]').forEach((chip) => {
      chip.addEventListener('click', () => {
        this.state.region = chip.getAttribute('data-region-chip');
        const sel = document.getElementById('catRegion');
        if (sel) sel.value = this.state.region;
        triggerFilter();
      });
    });

    document.querySelectorAll('[data-view-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.view = btn.getAttribute('data-view-toggle');
        this.state.page = 1;
        this.syncViewTabs();
        this.renderResults();
      });
    });

    document.getElementById('catClearFilters')?.addEventListener('click', () => {
      this.state = {
        ...this.state,
        query: '',
        region: 'all',
        state: 'all',
        category: 'all',
        type: 'all',
        budget: 'all',
        duration: 'all',
        sort: 'popular',
        page: 1,
      };
      this.populateSelects();
      this.renderResults();
    });

    document.getElementById('mobileFilterToggle')?.addEventListener('click', () => {
      document.getElementById('filterSidebar')?.classList.toggle('is-mobile-open');
    });

    window.BVNavigation.wireSearchAutocomplete('catSearch', 'catSuggestList');
  },

  async renderResults() {
    const grid = document.getElementById('catalogResultsGrid');
    const countEl = document.getElementById('catalogCountLabel');
    const pagEl = document.getElementById('catalogPagination');
    if (!grid) return;

    grid.innerHTML = window.BVComponents.loadingSkeletons(6);

    try {
      const isDestView = this.state.view === 'destinations';
      const allItems = isDestView ? this.getAllDestinations() : this.getAllPackages();
      let items = this.applyClientFilters(allItems, isDestView);

      if (countEl) {
        const hasLiveDb = isDestView
          ? Array.isArray(this.state.dbDestinations) && this.state.dbDestinations.length > 0
          : Array.isArray(this.state.dbPackages) && this.state.dbPackages.length > 0;
        const label = hasLiveDb ? 'Live Catalog + Seed' : window.BVi18n.t('common.sampleData');
        countEl.textContent = `${items.length} ${isDestView ? 'destinations' : 'packages'} (${label})`;
      }

      if (items.length === 0) {
        grid.innerHTML = `<div style="grid-column:1/-1">${window.BVComponents.emptyState(
          window.BVi18n.t('common.noResultsTitle'),
          window.BVi18n.t('common.noResultsDesc')
        )}</div>`;
        if (pagEl) pagEl.innerHTML = '';
        return;
      }

      const totalPages = Math.ceil(items.length / this.state.perPage);
      if (this.state.page > totalPages) this.state.page = 1;
      const start = (this.state.page - 1) * this.state.perPage;
      const slice = items.slice(start, start + this.state.perPage);

      grid.innerHTML = slice.map((item) =>
        isDestView ? window.BVComponents.destinationCard(item) : window.BVComponents.packageCard(item)
      ).join('');

      if (pagEl) {
        if (totalPages <= 1) {
          pagEl.innerHTML = '';
        } else {
          pagEl.innerHTML = `
            <button type="button" class="page-btn" ${this.state.page === 1 ? 'disabled' : ''} data-pg="${this.state.page - 1}">←</button>
            ${Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => `
              <button type="button" class="page-btn ${p === this.state.page ? 'is-active' : ''}" data-pg="${p}">${p}</button>
            `).join('')}
            <button type="button" class="page-btn" ${this.state.page === totalPages ? 'disabled' : ''} data-pg="${this.state.page + 1}">→</button>
          `;
          pagEl.querySelectorAll('[data-pg]').forEach((btn) => {
            btn.addEventListener('click', () => {
              this.state.page = Number(btn.getAttribute('data-pg'));
              this.renderResults();
              document.getElementById('catalogTopAnchor')?.scrollIntoView({ behavior: 'smooth' });
            });
          });
        }
      }
    } catch {
      grid.innerHTML = `<div style="grid-column:1/-1">${window.BVComponents.errorState('catRetryBtn')}</div>`;
      document.getElementById('catRetryBtn')?.addEventListener('click', () => this.renderResults());
    }
  },

  renderStatesDirectory() {
    const mount = document.getElementById('statesDirectoryGrid');
    if (!mount) return;
    const states = window.BV_STATES || [];
    const destCounts = {};
    this.getAllDestinations().forEach((d) => {
      const code = d.stateCode || this.matchStateCode(d.stateName);
      if (code) destCounts[code] = (destCounts[code] || 0) + 1;
    });

    mount.innerHTML = states.map((s) => `
      <button type="button" class="state-pill-card" data-pick-state="${s.code}" data-pick-region="${s.region}">
        <div style="text-align:start">
          <div style="font-size:13px;font-weight:600;color:var(--color-navy)">${window.BVUI.escapeHTML(s.name)}</div>
          <div style="font-size:11px;color:var(--color-text-secondary)">${s.type === 'ut' ? 'Union Territory' : 'State'} · ${window.BVi18n.t(`regions.${s.region}`)}</div>
        </div>
        <span class="badge ${s.type === 'ut' ? 'badge-purple' : 'badge-primary'}" style="font-size:10px">${destCounts[s.code] || 0}</span>
      </button>
    `).join('');

    mount.querySelectorAll('[data-pick-state]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.state = btn.getAttribute('data-pick-state');
        this.state.region = 'all';
        this.state.view = 'destinations';
        this.state.page = 1;
        this.populateSelects();
        this.renderResults();
        document.getElementById('catalogTopAnchor')?.scrollIntoView({ behavior: 'smooth' });
      });
    });
  },
};