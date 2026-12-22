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
    view: 'packages' // 'packages' or 'destinations'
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

    this.populateSelects();
    this.bindControls();
    this.renderStatesDirectory();
    await this.renderResults();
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
      this.state = { ...this.state, query: '', region: 'all', state: 'all', category: 'all', type: 'all', budget: 'all', duration: 'all', sort: 'popular', page: 1 };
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
      const filters = {
        query: this.state.query,
        region: this.state.region,
        state: this.state.state,
        category: this.state.category,
        type: this.state.type,
        budget: this.state.budget,
        duration: this.state.duration,
        sort: this.state.sort
      };

      const isDestView = this.state.view === 'destinations';
      let result = isDestView
        ? await window.BVDataService.getDestinations(filters)
        : await window.BVDataService.getPackages(filters);

      let items = result.items || [];

      if (isDestView) {
        if (this.state.budget !== 'all') {
          const b = window.BV_CONFIG.budgetRanges.find((x) => x.id === this.state.budget);
          if (b) items = items.filter((d) => d.startingPrice >= b.min && d.startingPrice <= b.max);
        }
        if (this.state.duration !== 'all') {
          const dur = window.BV_CONFIG.durationRanges.find((x) => x.id === this.state.duration);
          if (dur) items = items.filter((d) => d.durationDays >= dur.min && d.durationDays <= dur.max);
        }
        if (this.state.sort === 'price-asc') items.sort((a, b) => a.startingPrice - b.startingPrice);
        else if (this.state.sort === 'price-desc') items.sort((a, b) => b.startingPrice - a.startingPrice);
        else if (this.state.sort === 'duration') items.sort((a, b) => a.durationDays - b.durationDays);
      }

      if (countEl) {
        countEl.textContent = `${items.length} ${isDestView ? 'destinations' : 'packages'} (${window.BVi18n.t('common.sampleData')})`;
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
    (window.BV_DESTINATIONS || []).forEach((d) => {
      destCounts[d.stateCode] = (destCounts[d.stateCode] || 0) + 1;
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
  }
};
