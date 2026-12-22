/**
 * Reusable HTML Component Builders
 * Header, Mobile Drawer, Footer, Destination Card, Package Card, Empty/Error/Skeleton states.
 */
window.BVComponents = {
  getCurrentPage() {
    const p = window.location.pathname.split('/').pop();
    return p || 'index.html';
  },

  renderHeader(mountId = 'site-header-mount') {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);
    const page = this.getCurrentPage();
    const savedCount = window.BVStorage.getSavedIds().length;
    const langMeta = window.BVi18n.getLangMeta(window.BVi18n.currentLang);
    const sessionUser = window.BVStorage.get(window.BV_CONFIG.storageKeys.previewUser, null);

    const navItems = [
      { href: 'index.html', key: 'nav.home', match: ['index.html', ''] },
      { href: 'destinations.html', key: 'nav.destinations', match: ['destinations.html'] },
      { href: 'destinations.html?view=packages', key: 'nav.packages', match: ['package-details.html'] },
      { href: 'experiences.html', key: 'nav.experiences', match: ['experiences.html'] },
      { href: 'about.html', key: 'nav.about', match: ['about.html'] },
      { href: 'contact.html', key: 'nav.contact', match: ['contact.html'] }
    ];

    const desktopLinks = navItems.map((n) => `
      <a href="${n.href}" class="nav-link ${n.match.includes(page) ? 'is-active' : ''}" data-i18n="${n.key}">${t(n.key)}</a>
    `).join('');

    const authBlock = sessionUser ? `
      <div class="profile-menu-wrap header-auth-desktop">
        <button type="button" class="profile-trigger" id="bvProfileTrigger" aria-expanded="false" aria-haspopup="true">
          <span class="avatar-circle">${window.BVUI.escapeHTML((sessionUser.name || 'T').charAt(0).toUpperCase())}</span>
          <span>${window.BVUI.escapeHTML((sessionUser.name || 'Traveler').split(' ')[0])}</span>
          ${window.BVUI.icons.chevronDown}
        </button>
        <div class="dropdown-panel" id="bvProfileDropdown" role="menu">
          <div class="dropdown-header">
            <strong style="font-size:13px">${window.BVUI.escapeHTML(sessionUser.name || 'Guest')}</strong>
            <div style="font-size:11px;color:#697386">Preview Session</div>
          </div>
          <a href="dashboard.html" class="dropdown-item" role="menuitem" data-i18n="nav.dashboard">${t('nav.dashboard')}</a>
          <a href="my-bookings.html" class="dropdown-item" role="menuitem" data-i18n="nav.myBookings">${t('nav.myBookings')}</a>
          <a href="saved-trips.html" class="dropdown-item" role="menuitem" data-i18n="nav.saved">${t('nav.saved')}</a>
          <a href="cancellation.html" class="dropdown-item" role="menuitem" data-i18n="dashboard.cancellations">${t('dashboard.cancellations')}</a>
          <button type="button" class="dropdown-item is-danger" id="bvLogoutBtn" role="menuitem" data-i18n="nav.logout">${t('nav.logout')}</button>
        </div>
      </div>
    ` : `
      <div class="flex items-center gap-2 header-auth-desktop">
        <a href="login.html" class="btn btn-secondary btn-sm" data-i18n="nav.login">${t('nav.login')}</a>
        <a href="register.html" class="btn btn-primary btn-sm" data-i18n="nav.register">${t('nav.register')}</a>
      </div>
    `;

    mount.innerHTML = `
      <a href="#main-content" class="skip-link" data-i18n="nav.skip">${t('nav.skip')}</a>
      <div class="env-notice-bar">
        <div class="container env-notice-inner">
          <span class="env-notice-badge">
            <span class="env-notice-dot"></span>
            <span data-i18n="env.badge">${t('env.badge')}</span>
          </span>
          <span data-i18n="env.notice">${t('env.notice')}</span>
        </div>
      </div>
      <header class="site-header" id="siteHeader">
        <div class="container header-inner">
          <a href="index.html" class="brand-logo" aria-label="BharatVoyage Home">
            <img src="assets/logo/logo.svg" alt="BharatVoyage — Pan-India Travel" width="190" height="38" />
          </a>

          <nav class="nav-desktop" aria-label="Primary Navigation">
            ${desktopLinks}
          </nav>

          <div class="header-actions">
            <button type="button" class="lang-btn" id="bvLangOpenBtn" aria-label="${t('nav.selectLanguage')}" data-i18n-aria="nav.selectLanguage">
              ${window.BVUI.icons.globe}
              <span class="lang-label-text js-current-lang-label">${langMeta.native}</span>
            </button>

            <a href="saved-trips.html" class="header-icon-btn" aria-label="${t('nav.saved')}" data-i18n-aria="nav.saved">
              ${window.BVUI.icons.heart}
              <span class="header-badge-count ${savedCount ? '' : 'hidden'}" id="bvSavedBadge">${savedCount}</span>
            </a>

            ${authBlock}

            <button type="button" class="mobile-menu-toggle" id="bvMobileMenuOpen" aria-label="${t('nav.openMenu')}" data-i18n-aria="nav.openMenu" aria-expanded="false">
              ${window.BVUI.icons.menu}
            </button>
          </div>
        </div>
      </header>

      <div class="mobile-drawer-overlay" id="bvDrawerOverlay"></div>
      <aside class="mobile-drawer" id="bvMobileDrawer" aria-label="Mobile Navigation" aria-hidden="true">
        <div class="mobile-drawer-header">
          <img src="assets/logo/logo.svg" alt="BharatVoyage" width="150" height="30" />
          <button type="button" class="header-icon-btn" id="bvMobileMenuClose" aria-label="${t('nav.closeMenu')}">
            ${window.BVUI.icons.close}
          </button>
        </div>
        <div class="mobile-drawer-body">
          ${navItems.map((n) => `<a href="${n.href}" class="mobile-nav-link ${n.match.includes(page) ? 'is-active' : ''}" data-i18n="${n.key}">${t(n.key)}</a>`).join('')}
          <hr style="border:none;border-top:1px solid var(--color-border);margin:10px 0"/>
          <a href="dashboard.html" class="mobile-nav-link" data-i18n="nav.dashboard">${t('nav.dashboard')}</a>
          <a href="my-bookings.html" class="mobile-nav-link" data-i18n="nav.myBookings">${t('nav.myBookings')}</a>
          <a href="saved-trips.html" class="mobile-nav-link" data-i18n="nav.saved">${t('nav.saved')}</a>
          <a href="cancellation.html" class="mobile-nav-link" data-i18n="dashboard.cancellations">${t('dashboard.cancellations')}</a>
          <a href="admin.html" class="mobile-nav-link" data-i18n="nav.admin">${t('nav.admin')}</a>
        </div>
        <div class="mobile-drawer-footer">
          <button type="button" class="btn btn-secondary btn-block" id="bvMobileLangBtn">
            ${window.BVUI.icons.globe}
            <span class="js-current-lang-label">${langMeta.native}</span>
          </button>
          ${sessionUser
            ? `<button type="button" class="btn btn-danger-outline btn-block" id="bvMobileLogoutBtn" data-i18n="nav.logout">${t('nav.logout')}</button>`
            : `<div class="grid grid-2" style="gap:8px">
                 <a href="login.html" class="btn btn-outline btn-sm" data-i18n="nav.login">${t('nav.login')}</a>
                 <a href="register.html" class="btn btn-primary btn-sm" data-i18n="nav.register">${t('nav.register')}</a>
               </div>`
          }
        </div>
      </aside>
    `;
  },

  renderFooter(mountId = 'site-footer-mount') {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);
    mount.innerHTML = `
      <footer class="site-footer">
        <div class="container">
          <div class="footer-grid">
            <div class="footer-brand">
              <img src="assets/logo/logo-light.svg" alt="BharatVoyage" width="185" height="37" />
              <p data-i18n="brand.footerDesc">${t('brand.footerDesc')}</p>
              <div class="social-row">
                <a href="contact.html" class="social-link" aria-label="Instagram (Placeholder)">IG</a>
                <a href="contact.html" class="social-link" aria-label="X / Twitter (Placeholder)">X</a>
                <a href="contact.html" class="social-link" aria-label="YouTube (Placeholder)">YT</a>
                <a href="contact.html" class="social-link" aria-label="LinkedIn (Placeholder)">IN</a>
              </div>
            </div>

            <div>
              <h4 class="footer-heading" data-i18n="footer.destinations">${t('footer.destinations')}</h4>
              <ul class="footer-links">
                <li><a href="destinations.html?region=north" data-i18n="regions.north">${t('regions.north')}</a></li>
                <li><a href="destinations.html?region=south" data-i18n="regions.south">${t('regions.south')}</a></li>
                <li><a href="destinations.html?region=east" data-i18n="regions.east">${t('regions.east')}</a></li>
                <li><a href="destinations.html?region=west" data-i18n="regions.west">${t('regions.west')}</a></li>
                <li><a href="destinations.html?region=central" data-i18n="regions.central">${t('regions.central')}</a></li>
                <li><a href="destinations.html?region=northeast" data-i18n="regions.northeast">${t('regions.northeast')}</a></li>
                <li><a href="destinations.html?region=ut" data-i18n="regions.ut">${t('regions.ut')}</a></li>
              </ul>
            </div>

            <div>
              <h4 class="footer-heading" data-i18n="footer.company">${t('footer.company')}</h4>
              <ul class="footer-links">
                <li><a href="about.html" data-i18n="nav.about">${t('nav.about')}</a></li>
                <li><a href="experiences.html" data-i18n="nav.experiences">${t('nav.experiences')}</a></li>
                <li><a href="destinations.html" data-i18n="nav.destinations">${t('nav.destinations')}</a></li>
                <li><a href="admin.html" data-i18n="nav.admin">${t('nav.admin')}</a></li>
              </ul>
            </div>

            <div>
              <h4 class="footer-heading" data-i18n="footer.support">${t('footer.support')}</h4>
              <ul class="footer-links">
                <li><a href="contact.html" data-i18n="nav.contact">${t('nav.contact')}</a></li>
                <li><a href="my-bookings.html" data-i18n="nav.myBookings">${t('nav.myBookings')}</a></li>
                <li><a href="cancellation.html" data-i18n="dashboard.cancellations">${t('dashboard.cancellations')}</a></li>
                <li><a href="voucher.html" data-i18n="voucher.title">${t('voucher.title')}</a></li>
                <li><a href="dashboard.html" data-i18n="nav.dashboard">${t('nav.dashboard')}</a></li>
              </ul>
            </div>

            <div>
              <h4 class="footer-heading" data-i18n="footer.newsletter">${t('footer.newsletter')}</h4>
              <p style="font-size:13px;color:#B6C0DB" data-i18n="home.newsletterDesc">${t('home.newsletterDesc')}</p>
              <form class="footer-newsletter-form" id="bvFooterNewsletter">
                <label for="bvFooterEmail" class="sr-only">${t('home.newsletterPlaceholder')}</label>
                <input type="email" id="bvFooterEmail" required placeholder="${t('home.newsletterPlaceholder')}" data-i18n-placeholder="home.newsletterPlaceholder" />
                <button type="submit" class="btn btn-purple btn-sm" data-i18n="home.newsletterBtn">${t('home.newsletterBtn')}</button>
              </form>
            </div>
          </div>

          <div class="footer-bottom">
            <span data-i18n="footer.copyright">${t('footer.copyright')}</span>
            <div class="footer-legal-links">
              <a href="about.html#terms" data-i18n="footer.terms">${t('footer.terms')}</a>
              <a href="about.html#privacy" data-i18n="footer.privacy">${t('footer.privacy')}</a>
              <a href="cancellation.html" data-i18n="footer.cancellation">${t('footer.cancellation')}</a>
            </div>
          </div>
        </div>
      </footer>
    `;
  },

  destinationCard(dest) {
    const saved = window.BVStorage.isSaved(dest.id);
    const t = (k) => window.BVi18n.t(k);
    return `
      <article class="card card-interactive">
        <div class="card-media">
          <img src="${dest.image}" alt="${window.BVUI.escapeHTML(dest.name)}, ${window.BVUI.escapeHTML(dest.stateName)}" loading="lazy" width="480" height="360" />
          <div class="card-media-badges">
            <span class="badge badge-overlay">${window.BVUI.escapeHTML(t(`regions.${dest.region}`))}</span>
          </div>
          <button type="button" class="card-fav-btn ${saved ? 'is-saved' : ''}" data-fav-id="${dest.id}" aria-label="${saved ? 'Remove from saved' : 'Save trip'}">
            ${saved ? window.BVUI.icons.heartFill : window.BVUI.icons.heart}
          </button>
        </div>
        <div class="card-body">
          <div class="card-meta-row">
            <span class="flex items-center gap-1">${window.BVUI.icons.mapPin} ${window.BVUI.escapeHTML(dest.stateName)}</span>
            <span class="flex items-center gap-1">${window.BVUI.icons.star} ${dest.sampleRating} <span style="font-size:10px">(${t('common.sampleData')})</span></span>
          </div>
          <h3 class="card-title">${window.BVUI.escapeHTML(dest.name)}</h3>
          <p class="card-desc">${window.BVUI.escapeHTML(dest.summary)}</p>
          <div class="card-footer">
            <div class="price-block">
              <span class="price-label">${t('common.startingFrom')}</span>
              <span class="price-amount">${window.BVUI.formatINR(dest.startingPrice)}</span>
              <span class="price-unit">${dest.durationDays} ${t('common.days')} · ${t('common.perPerson')}</span>
            </div>
            <a href="package-details.html?id=${encodeURIComponent(dest.id)}" class="btn btn-primary btn-sm">${t('common.explore')}</a>
          </div>
        </div>
      </article>
    `;
  },

  packageCard(pkg) {
    const saved = window.BVStorage.isSaved(pkg.id);
    const t = (k) => window.BVi18n.t(k);
    const img = (pkg.images && pkg.images[0]) || 'assets/images/rajasthan.jpg';
    return `
      <article class="card card-interactive">
        <div class="card-media">
          <img src="${img}" alt="${window.BVUI.escapeHTML(pkg.title)} in ${window.BVUI.escapeHTML(pkg.stateName)}" loading="lazy" width="480" height="360" />
          <div class="card-media-badges">
            <span class="badge badge-overlay">${window.BVUI.formatCategoryLabel(pkg.category)}</span>
            <span class="badge badge-purple">${pkg.durationDays}D / ${pkg.durationNights}N</span>
          </div>
          <button type="button" class="card-fav-btn ${saved ? 'is-saved' : ''}" data-fav-id="${pkg.id}" aria-label="${saved ? 'Remove from saved' : 'Save package'}">
            ${saved ? window.BVUI.icons.heartFill : window.BVUI.icons.heart}
          </button>
        </div>
        <div class="card-body">
          <div class="card-meta-row">
            <span class="flex items-center gap-1">${window.BVUI.icons.mapPin} ${window.BVUI.escapeHTML(pkg.stateName)}</span>
            <span class="badge badge-neutral" style="font-size:10px;padding:2px 8px">${t('common.sampleData')}</span>
          </div>
          <h3 class="card-title">${window.BVUI.escapeHTML(pkg.title)}</h3>
          <p class="card-desc">${window.BVUI.escapeHTML(pkg.description)}</p>
          <div class="card-footer">
            <div class="price-block">
              <span class="price-label">${t('common.startingFrom')}</span>
              <span class="price-amount">${window.BVUI.formatINR(pkg.priceINR)}</span>
              <span class="price-unit">${t(`common.${pkg.pricingBasis || 'perPerson'}`)} · ${t('common.checkAvailability')}</span>
            </div>
            <a href="package-details.html?id=${encodeURIComponent(pkg.id)}" class="btn btn-primary btn-sm">${t('common.viewDetails')}</a>
          </div>
        </div>
      </article>
    `;
  },

  emptyState(title, desc, ctaLabel = '', ctaHref = 'destinations.html') {
    return `
      <div class="state-box">
        <div class="state-icon">${window.BVUI.icons.search}</div>
        <h3>${window.BVUI.escapeHTML(title)}</h3>
        <p style="max-width:440px">${window.BVUI.escapeHTML(desc)}</p>
        ${ctaLabel ? `<a href="${ctaHref}" class="btn btn-primary mt-2">${window.BVUI.escapeHTML(ctaLabel)}</a>` : ''}
      </div>
    `;
  },

  errorState(onRetryId = 'bvRetryBtn') {
    const t = (k) => window.BVi18n.t(k);
    return `
      <div class="state-box" role="alert">
        <div class="state-icon" style="background:var(--color-error-bg);color:var(--color-error)">${window.BVUI.icons.info}</div>
        <h3>${t('common.errorTitle')}</h3>
        <p>${t('common.errorDesc')}</p>
        <button type="button" class="btn btn-outline mt-2" id="${onRetryId}">${t('common.retry')}</button>
      </div>
    `;
  },

  loadingSkeletons(count = 3) {
    return Array.from({ length: count }, () => `
      <div class="card">
        <div class="skeleton" style="aspect-ratio:4/3;width:100%"></div>
        <div class="card-body">
          <div class="skeleton" style="height:12px;width:45%;margin-bottom:10px"></div>
          <div class="skeleton" style="height:20px;width:85%;margin-bottom:10px"></div>
          <div class="skeleton" style="height:36px;width:100%;margin-bottom:14px"></div>
          <div class="skeleton" style="height:36px;width:60%"></div>
        </div>
      </div>
    `).join('');
  },

  bookingProgress(activeStep = 1) {
    const t = (k) => window.BVi18n.t(k);
    const steps = [
      { n: 1, label: t('booking.step1') },
      { n: 2, label: t('booking.step2') },
      { n: 3, label: t('booking.step3') },
      { n: 4, label: t('booking.step4') }
    ];
    return `
      <div class="booking-steps" aria-label="Booking progress">
        ${steps.map((s, idx) => {
          const cls = s.n < activeStep ? 'is-complete' : s.n === activeStep ? 'is-active' : '';
          return `
            <div class="booking-step ${cls}" ${s.n === activeStep ? 'aria-current="step"' : ''}>
              <span class="booking-step-num">${s.n < activeStep ? '✓' : s.n}</span>
              <span>${s.label}</span>
            </div>
            ${idx < steps.length - 1 ? '<span class="booking-step-line" aria-hidden="true"></span>' : ''}
          `;
        }).join('')}
      </div>
    `;
  }
};
