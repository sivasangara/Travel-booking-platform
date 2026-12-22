/**
 * Role-Aware Administration Portal Controller (UI Shell Only)
 * Every real mutation MUST be verified & authorized by backend RBAC.
 */
window.BVAdmin = {
  init() {
    document.getElementById('kpiAdminStates')?.replaceChildren(document.createTextNode(String(window.BV_STATES.length)));
    document.getElementById('kpiAdminDests')?.replaceChildren(document.createTextNode(String(window.BV_DESTINATIONS.length)));
    document.getElementById('kpiAdminPkgs')?.replaceChildren(document.createTextNode(String(window.BV_PACKAGES.length)));
    document.getElementById('kpiAdminReqs')?.replaceChildren(document.createTextNode(String(window.BVDataService.getPreviewRequests().length)));

    this.renderPackagesTable('');
    this.renderCancellationsTable();
    this.renderBookingsTable();

    document.getElementById('adminPkgSearch')?.addEventListener('input', (e) => {
      this.renderPackagesTable(e.target.value);
    });

    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const t = btn.getAttribute('data-admin-tab');
        document.querySelectorAll('[data-admin-tab]').forEach((b) => b.classList.toggle('is-active', b === btn));
        document.querySelectorAll('[data-admin-panel]').forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-admin-panel') !== t));
      });
    });
  },

  renderPackagesTable(search) {
    const mount = document.getElementById('adminPackagesTable');
    if (!mount) return;
    const q = search.trim().toLowerCase();
    const list = (window.BV_PACKAGES || []).filter((p) =>
      !q || p.title.toLowerCase().includes(q) || p.stateName.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)
    );
    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>ID</th><th>Package</th><th>State / UT</th><th>Duration</th><th>Price (INR)</th><th>Status</th></tr></thead>
          <tbody>
            ${list.map((p) => `
              <tr>
                <td><code>${p.id}</code></td>
                <td><strong>${window.BVUI.escapeHTML(p.title)}</strong></td>
                <td>${window.BVUI.escapeHTML(p.stateName)}</td>
                <td>${p.durationDays}D / ${p.durationNights}N</td>
                <td class="currency-amount">${window.BVUI.formatINR(p.priceINR)}</td>
                <td><span class="badge badge-neutral">Seed Catalog</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  renderBookingsTable() {
    const mount = document.getElementById('adminBookingsTable');
    if (!mount) return;
    const reqs = window.BVDataService.getPreviewRequests();
    if (!reqs.length) {
      mount.innerHTML = window.BVComponents.emptyState('No preview reservation requests', 'Submitted requests from checkout will appear here awaiting backend confirmation.');
      return;
    }
    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Ref</th><th>Package</th><th>Date</th><th>Est. INR</th><th>Status</th></tr></thead>
          <tbody>
            ${reqs.map((r) => `
              <tr>
                <td><strong>${window.BVUI.escapeHTML(r.ref)}</strong></td>
                <td>${window.BVUI.escapeHTML(r.packageTitle)}</td>
                <td>${window.BVUI.formatDateIN(r.departureDate)}</td>
                <td class="currency-amount">${window.BVUI.formatINR(r.estimatedTotalINR)}</td>
                <td><span class="badge badge-warning">Pending Verification</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  renderCancellationsTable() {
    const mount = document.getElementById('adminCancelsTable');
    if (!mount) return;
    window.BVDashboard.renderCancellationsList('adminCancelsTable', window.BVDataService.getPreviewCancellations());
  }
};
