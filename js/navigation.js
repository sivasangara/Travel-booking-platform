/**
 * Header, Mobile Drawer, Language Selector, Profile Dropdown, Favorites & Search Suggestions
 */
window.BVNavigation = {
  _globalsBound: false,

  init() {
    const header = document.getElementById('siteHeader');
    const drawer = document.getElementById('bvMobileDrawer');
    const overlay = document.getElementById('bvDrawerOverlay');
    const openBtn = document.getElementById('bvMobileMenuOpen');
    const closeBtn = document.getElementById('bvMobileMenuClose');

    // Sticky scroll shadow (safe to sync immediately)
    const onScroll = () => {
      if (header) header.classList.toggle('is-scrolled', window.scrollY > 12);
    };
    onScroll();

    // Drawer toggle (bound to newly rendered header elements)
    const setDrawer = (open) => {
      if (!drawer || !overlay) return;
      drawer.classList.toggle('is-open', open);
      overlay.classList.toggle('is-open', open);
      drawer.setAttribute('aria-hidden', String(!open));
      if (openBtn) openBtn.setAttribute('aria-expanded', String(open));
      document.body.style.overflow = open ? 'hidden' : '';
    };
    openBtn?.addEventListener('click', () => setDrawer(true));
    closeBtn?.addEventListener('click', () => setDrawer(false));
    overlay?.addEventListener('click', () => setDrawer(false));

    // Language switcher triggers
    document.getElementById('bvLangOpenBtn')?.addEventListener('click', () => window.BVi18n.openLanguageModal());
    document.getElementById('bvMobileLangBtn')?.addEventListener('click', () => {
      setDrawer(false);
      window.BVi18n.openLanguageModal();
    });

    // Profile dropdown
    const profileTrigger = document.getElementById('bvProfileTrigger');
    const profileMenu = document.getElementById('bvProfileDropdown');
    profileTrigger?.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = profileMenu.classList.toggle('is-open');
      profileTrigger.setAttribute('aria-expanded', String(isOpen));
    });

    // Logout handlers
    const doLogout = () => {
      window.BVStorage.remove(window.BV_CONFIG.storageKeys.previewUser);
      window.BVUI.toast('Signed out from preview session.', 'info');
      setTimeout(() => {
        window.location.href = 'index.html';
      }, 450);
    };
    document.getElementById('bvLogoutBtn')?.addEventListener('click', doLogout);
    document.getElementById('bvMobileLogoutBtn')?.addEventListener('click', doLogout);

    // Newsletter subscription
    document.getElementById('bvFooterNewsletter')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = e.target.querySelector('input[type="email"]');
      if (!inp || !window.BVValidate.isEmail(inp.value)) {
        window.BVUI.toast(window.BVi18n.t('validation.email'), 'error');
        return;
      }
      inp.value = '';
      window.BVUI.toast(window.BVi18n.t('home.newsletterSuccess'), 'success');
    });

    // Bind document/window-level listeners ONCE only (prevents duplicate toggles on language switch)
    if (!this._globalsBound) {
      this._globalsBound = true;

      window.addEventListener('scroll', () => {
        const hdr = document.getElementById('siteHeader');
        if (hdr) hdr.classList.toggle('is-scrolled', window.scrollY > 12);
      }, { passive: true });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          const d = document.getElementById('bvMobileDrawer');
          const o = document.getElementById('bvDrawerOverlay');
          const ob = document.getElementById('bvMobileMenuOpen');
          d?.classList.remove('is-open');
          o?.classList.remove('is-open');
          d?.setAttribute('aria-hidden', 'true');
          ob?.setAttribute('aria-expanded', 'false');
          document.body.style.overflow = '';
          document.getElementById('bvProfileDropdown')?.classList.remove('is-open');
          document.getElementById('bvLangModal')?.classList.remove('is-open');
          document.getElementById('heroTravelerPopover')?.classList.remove('is-open');
        }
      });

      document.addEventListener('click', (e) => {
        const pm = document.getElementById('bvProfileDropdown');
        const pt = document.getElementById('bvProfileTrigger');
        if (pm && !pm.contains(e.target) && e.target !== pt) {
          pm.classList.remove('is-open');
          pt?.setAttribute('aria-expanded', 'false');
        }

        // Global delegated favorite button handler
        const favBtn = e.target.closest('[data-fav-id]');
        if (favBtn) {
          e.preventDefault();
          const id = favBtn.getAttribute('data-fav-id');
          const { added, count } = window.BVStorage.toggleSavedId(id);
          document.querySelectorAll(`[data-fav-id="${id}"]`).forEach((b) => {
            b.classList.toggle('is-saved', added);
            b.innerHTML = added ? window.BVUI.icons.heartFill : window.BVUI.icons.heart;
            b.setAttribute('aria-label', added ? 'Remove from saved' : 'Save trip');
          });
          const badge = document.getElementById('bvSavedBadge');
          if (badge) {
            badge.textContent = count;
            badge.classList.toggle('hidden', count === 0);
          }
          window.BVUI.toast(added ? window.BVi18n.t('common.saved') : window.BVi18n.t('common.remove'), 'success', 2000);
        }
      });

      window.addEventListener('bv:saved-changed', (ev) => {
        const badge = document.getElementById('bvSavedBadge');
        if (badge) {
          badge.textContent = ev.detail.count;
          badge.classList.toggle('hidden', ev.detail.count === 0);
        }
      });
    }
  },

  wireSearchAutocomplete(inputId, listId) {
    const input = document.getElementById(inputId);
    const list = document.getElementById(listId);
    if (!input || !list) return;

    const renderSuggestions = (query) => {
      const q = query.trim().toLowerCase();
      if (!q) {
        list.classList.remove('is-open');
        return;
      }
      const destMatches = (window.BV_DESTINATIONS || [])
        .filter((d) => d.name.toLowerCase().includes(q) || d.stateName.toLowerCase().includes(q) || d.region.toLowerCase().includes(q))
        .slice(0, 6);
      const stateMatches = (window.BV_STATES || [])
        .filter((s) => s.name.toLowerCase().includes(q))
        .slice(0, 3);

      const html = [
        ...destMatches.map((d) => `
          <button type="button" class="suggest-item" data-suggest-val="${window.BVUI.escapeHTML(d.name)}">
            <span><strong>${window.BVUI.escapeHTML(d.name)}</strong> · ${window.BVUI.escapeHTML(d.stateName)}</span>
            <span class="badge badge-neutral" style="font-size:10px">${window.BVUI.formatINR(d.startingPrice)}</span>
          </button>
        `),
        ...stateMatches.map((s) => `
          <button type="button" class="suggest-item" data-suggest-val="${window.BVUI.escapeHTML(s.name)}">
            <span><strong>${window.BVUI.escapeHTML(s.name)}</strong></span>
            <span class="badge badge-purple" style="font-size:10px">${s.type === 'ut' ? 'UT' : 'State'}</span>
          </button>
        `)
      ].join('');

      if (!html) {
        list.classList.remove('is-open');
        return;
      }
      list.innerHTML = html;
      list.classList.add('is-open');
      list.querySelectorAll('[data-suggest-val]').forEach((btn) => {
        btn.addEventListener('click', () => {
          input.value = btn.getAttribute('data-suggest-val');
          list.classList.remove('is-open');
        });
      });
    };

    input.addEventListener('input', (e) => renderSuggestions(e.target.value));
    input.addEventListener('focus', () => {
      if (input.value.trim()) renderSuggestions(input.value);
    });
    document.addEventListener('click', (e) => {
      if (!list.contains(e.target) && e.target !== input) list.classList.remove('is-open');
    });
  }
};
