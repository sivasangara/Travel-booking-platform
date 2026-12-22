/**
 * Customer Dashboard, My Bookings, Saved Trips & Cancellation Request Controller
 */
window.BVDashboard = {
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

  initDashboard() {
    const t = (k) => window.BVi18n.t(k);
    const reqs = window.BVDataService.getPreviewRequests();
    const cancels = window.BVDataService.getPreviewCancellations();
    const saved = this.getAllSavedItems();
    const user = window.BVStorage.get(window.BV_CONFIG.storageKeys.previewUser, null);

    const welcomeEl = document.getElementById('dashWelcomeName');
    if (welcomeEl) welcomeEl.textContent = user ? user.name : 'Traveler';

    document.getElementById('kpiTotalTrips')?.replaceChildren(document.createTextNode(String(reqs.length)));
    document.getElementById('kpiSavedTrips')?.replaceChildren(document.createTextNode(String(saved.length)));
    document.getElementById('kpiCancels')?.replaceChildren(document.createTextNode(String(cancels.length)));

    this.renderBookingsTable('dashBookingsMount', reqs);
    this.renderSavedGrid('dashSavedMount', saved);
    this.renderCancellationsList('dashCancelsMount', cancels);

    // Dashboard sidebar tabs
    document.querySelectorAll('[data-dash-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = btn.getAttribute('data-dash-tab');
        document.querySelectorAll('[data-dash-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('[data-dash-panel]').forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-dash-panel') !== target));
      });
    });

    // Settings language picker shortcut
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
      window.BVStorage.remove(window.BV_CONFIG.storageKeys.previewUser);
      window.BVUI.toast('Signed out from preview session.', 'info');
      setTimeout(() => (window.location.href = 'index.html'), 400);
    });
  },

  initMyBookingsPage() {
    const reqs = window.BVDataService.getPreviewRequests();
    this.renderBookingsTable('myBookingsMount', reqs);
  },

  initSavedPage() {
    const render = () => {
      const saved = this.getAllSavedItems();
      this.renderSavedGrid('savedTripsMount', saved);
    };
    render();
    window.addEventListener('bv:saved-changed', render);
  },

  initCancellationPage() {
    const t = (k) => window.BVi18n.t(k);
    const reqs = window.BVDataService.getPreviewRequests();
    const sel = document.getElementById('cancelBookingSelect');
    if (sel) {
      if (reqs.length === 0) {
        sel.innerHTML = `<option value="">No reservation requests found — enter demo reference below</option>`;
      } else {
        sel.innerHTML = reqs.map((r) => `<option value="${r.ref}">${r.ref} — ${r.packageTitle} (${window.BVUI.formatINR(r.estimatedTotalINR)})</option>`).join('');
      }
    }

    const renderHistory = () => {
      this.renderCancellationsList('cancelHistoryMount', window.BVDataService.getPreviewCancellations());
    };
    renderHistory();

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

      window.BVDataService.savePreviewCancellation({ bookingRef: ref, reason });
      reasonEl.value = '';
      renderHistory();
      window.BVUI.toast(t('cancellation.submitSuccess'), 'success', 4500);
    });
  },

  renderBookingsTable(mountId, reqs) {
    const mount = document.getElementById(mountId);
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);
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
              <th>${t('common.amount')} (INR)</th>
              <th>${t('common.status')}</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${reqs.map((r) => `
              <tr>
                <td><strong>${window.BVUI.escapeHTML(r.ref)}</strong></td>
                <td>${window.BVUI.escapeHTML(r.packageTitle)}<div style="font-size:12px;color:var(--color-text-secondary)">${window.BVUI.escapeHTML(r.stateName)}</div></td>
                <td>${window.BVUI.formatDateIN(r.departureDate)}</td>
                <td class="currency-amount">${window.BVUI.formatINR(r.estimatedTotalINR)}</td>
                <td><span class="badge badge-warning">Pending Verification</span></td>
                <td>
                  <div class="flex gap-2">
                    <a href="voucher.html?ref=${encodeURIComponent(r.ref)}" class="btn btn-outline btn-sm">Voucher</a>
                    <a href="cancellation.html?ref=${encodeURIComponent(r.ref)}" class="btn btn-danger-outline btn-sm">Cancel Req.</a>
                  </div>
                </td>
              </tr>
            `).join('')}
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
                <td><span class="badge badge-warning">Cancellation Requested</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  }
};
