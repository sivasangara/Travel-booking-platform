/**
 * Role-Aware Administration Portal Controller
 * Enforces live backend RBAC (staff, superuser) for all metrics, tables, and mutations.
 */
window.BVAdmin = {
  state: {
    user: null,
    role: 'user',
    overview: null,
    packages: [],
    editingPackageId: null,
    packageImageData: '',
    destinations: [],
    editingDestinationId: null,
    destinationImageData: '',
    bookings: [],
    users: [],
    bookingStatusFilter: '',
    activeTab: 'bookings',
  },

  normalizeRole(role) {
    return String(role || '').trim().toLowerCase();
  },

  getAuthHeaders() {
    const tokenKey = window.BV_CONFIG?.storageKeys?.authToken || 'bv_auth_token';
    const token =
      window.BVAuth?.getToken?.() ||
      window.BVStorage?.get?.(tokenKey, '') ||
      localStorage.getItem(tokenKey) ||
      '';
    return token ? { Authorization: `Bearer ${token}` } : {};
  },

  async apiFetch(path, options = {}) {
    const baseUrl = window.BV_CONFIG?.apiBaseUrl || '/api';
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(),
        ...(options.headers || {}),
      },
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      err.code = data.code;
      throw err;
    }
    return data;
  },

  isStaffOrHigher(role) {
    const r = this.normalizeRole(role);
    return r === 'staff' || r === 'superuser' || r === 'operator';
  },

  isSuperuser(role) {
    return this.normalizeRole(role) === 'superuser';
  },

  async init() {
    this.setStaticCatalogCounts();
    this.bindTabs();
    this.bindFilters();
    this.bindPackageForm();
    this.bindDestinationForm();

    const headers = this.getAuthHeaders();
    if (!headers.Authorization) {
      this.renderAccessDenied(
        'Authentication Required',
        'Sign in with a Staff or Superuser account to access the Administration Portal.',
        true
      );
      return;
    }

    try {
      const overviewRes = await this.apiFetch('/admin/overview');
      this.state.overview = overviewRes.metrics || {};

      const userKey = window.BV_CONFIG?.storageKeys?.authUser || 'bv_auth_user';
      const cachedUser = window.BVStorage?.get?.(userKey, null) || {};
      this.state.user = cachedUser;
      this.state.role = this.normalizeRole(
        overviewRes.role || cachedUser.role || 'user'
      );

      this.applyRoleUI();
      this.renderMetrics();
      await Promise.all([this.loadPackages(), this.loadDestinations()]);

      await this.loadBookings();
      if (this.isSuperuser(this.state.role)) {
        await this.loadUsers();
      }
    } catch (err) {
      if (err.status === 401) {
        this.renderAccessDenied(
          'Session Expired',
          'Your sign-in token is missing or expired. Log in again to continue.',
          true
        );
        return;
      }
      if (err.status === 403) {
        this.renderAccessDenied(
          'Access Denied (403)',
          'Your account does not have Staff or Superuser privileges for this portal.',
          false
        );
        return;
      }
      this.renderAccessDenied(
        'Unable to Load Admin Portal',
        err.message || 'Check that the backend server and /api/admin routes are running.',
        false
      );
    }
  },

  setStaticCatalogCounts() {
    document.getElementById('kpiAdminStates')?.replaceChildren(
      document.createTextNode(String(window.BV_STATES?.length ?? 0))
    );
    document.getElementById('kpiAdminDests')?.replaceChildren(
      document.createTextNode(String(window.BV_DESTINATIONS?.length ?? 0))
    );
    document.getElementById('kpiAdminPkgs')?.replaceChildren(
      document.createTextNode(String(window.BV_PACKAGES?.length ?? 0))
    );
  },

  applyRoleUI() {
    const canManageUsers = this.isSuperuser(this.state.role);

    document.querySelectorAll('[data-admin-role="superuser"]').forEach((el) => {
      el.classList.toggle('hidden', !canManageUsers);
    });

    const badge = document.getElementById('adminRoleBadge');
    if (badge) {
      badge.textContent = `Role: ${this.state.role}`;
    }
  },

  renderMetrics() {
    const m = this.state.overview || {};
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el && val !== undefined && val !== null) {
        el.replaceChildren(document.createTextNode(String(val)));
      }
    };

    setVal('kpiAdminPkgs', m.packages);
    setVal('kpiAdminReqs', m.pendingCancellations);
    setVal('kpiAdminBookings', m.bookings);
    setVal('kpiAdminDepartures', m.departures);
    setVal('kpiAdminUsers', m.users);
  },

  renderAccessDenied(title, message, showLoginCta) {
    const mount =
      document.getElementById('adminPortalMount') ||
      document.getElementById('main-content');
    if (!mount) return;

    mount.innerHTML = `
      <section class="section">
        <div class="container">
          <div class="state-box" role="alert">
            <div class="state-icon" style="background:var(--color-error-bg);color:var(--color-error)">!</div>
            <h3>${window.BVUI.escapeHTML(title)}</h3>
            <p style="max-width:480px">${window.BVUI.escapeHTML(message)}</p>
            <div class="flex gap-3 justify-center mt-4">
              ${showLoginCta ? '<a href="login.html" class="btn btn-primary">Sign In</a>' : ''}
              <a href="dashboard.html" class="btn btn-outline">Go to Dashboard</a>
            </div>
          </div>
        </div>
      </section>
    `;
  },

  bindTabs() {
    document.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const tab = btn.getAttribute('data-admin-tab');
        if (tab === 'users' && !this.isSuperuser(this.state.role)) return;

        this.state.activeTab = tab;
        document.querySelectorAll('[data-admin-tab]').forEach((b) =>
          b.classList.toggle('is-active', b === btn)
        );
        document.querySelectorAll('[data-admin-panel]').forEach((p) =>
          p.classList.toggle('hidden', p.getAttribute('data-admin-panel') !== tab)
        );

        if (tab === 'destinations' && !this.state.destinations.length) {
          await this.loadDestinations();
        }
        if (tab === 'users' && !this.state.users.length) {
          await this.loadUsers();
        }
      });
    });
  },

  bindFilters() {
    document.getElementById('adminPkgSearch')?.addEventListener('input', (e) => {
      this.renderPackagesTable(e.target.value);
    });

    document.getElementById('adminDestSearch')?.addEventListener('input', (e) => {
      this.renderDestinationsTable(e.target.value);
    });

    document.getElementById('adminBookingStatusFilter')?.addEventListener('change', async (e) => {
      this.state.bookingStatusFilter = e.target.value;
      await this.loadBookings();
    });
  },

  setImagePreview(imgId, clearBtnId, stateKey, src) {
    const img = document.getElementById(imgId);
    const clearBtn = document.getElementById(clearBtnId);
    this.state[stateKey] = src || '';

    if (img) {
      if (src) {
        img.src = src;
        img.classList.remove('hidden');
      } else {
        img.removeAttribute('src');
        img.classList.add('hidden');
      }
    }
    clearBtn?.classList.toggle('hidden', !src);
  },

  setPackageImagePreview(src) {
    this.setImagePreview('pkgImagePreview', 'clearPkgImageBtn', 'packageImageData', src);
  },

  setDestinationImagePreview(src) {
    this.setImagePreview('destImagePreview', 'clearDestImageBtn', 'destinationImageData', src);
  },

  fileToCompressedDataUrl(file, maxWidth = 960, quality = 0.8) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read selected image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file.'));
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  },

  resetPackageForm() {
    const form = document.getElementById('adminCreatePkgForm');
    const card = document.getElementById('addPackageCard');
    const heading = card?.querySelector('h3');
    const saveBtn = document.getElementById('adminSavePkgBtn');
    const idInput = document.getElementById('pkgId');
    const fileInput = document.getElementById('pkgImageFile');

    this.state.editingPackageId = null;
    form?.reset();
    if (fileInput) fileInput.value = '';
    this.setPackageImagePreview('');
    if (idInput) idInput.disabled = false;
    if (heading) heading.textContent = 'Add New Package';
    if (saveBtn) saveBtn.textContent = 'Save Package';
    card?.classList.add('hidden');
  },

  startEditPackage(pkg) {
    const card = document.getElementById('addPackageCard');
    const heading = card?.querySelector('h3');
    const saveBtn = document.getElementById('adminSavePkgBtn');
    const idInput = document.getElementById('pkgId');
    const fileInput = document.getElementById('pkgImageFile');

    this.state.editingPackageId = pkg._id || pkg.id;

    if (idInput) {
      idInput.value = pkg.id || pkg._id || '';
      idInput.disabled = true;
    }
    if (fileInput) fileInput.value = '';
    document.getElementById('pkgTitle').value = pkg.title || '';
    document.getElementById('pkgState').value = pkg.stateName || '';
    document.getElementById('pkgDays').value = pkg.durationDays ?? 5;
    document.getElementById('pkgNights').value = pkg.durationNights ?? 4;
    document.getElementById('pkgPrice').value = pkg.priceINR ?? 0;
    document.getElementById('pkgSummary').value = pkg.summary || '';
    this.setPackageImagePreview(pkg.image || '');

    if (heading) heading.textContent = 'Edit Package';
    if (saveBtn) saveBtn.textContent = 'Update Package';
    card?.classList.remove('hidden');
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  },

  async deletePackage(pkgId) {
    const confirmed = window.confirm('Delete this package? This action cannot be undone.');
    if (!confirmed) return;

    try {
      await this.apiFetch(`/admin/packages/${encodeURIComponent(pkgId)}`, {
        method: 'DELETE',
      });
      window.BVUI?.toast?.('Package deleted.', 'success');
      if (this.state.editingPackageId === pkgId) {
        this.resetPackageForm();
      }
      await this.loadPackages();
    } catch (err) {
      window.BVUI?.toast?.(err.message || 'Failed to delete package.', 'error');
    }
  },

  bindPackageForm() {
    const toggleBtn = document.getElementById('toggleAddPkgBtn');
    const cancelBtn = document.getElementById('cancelAddPkgBtn');
    const card = document.getElementById('addPackageCard');
    const form = document.getElementById('adminCreatePkgForm');
    const fileInput = document.getElementById('pkgImageFile');
    const clearImgBtn = document.getElementById('clearPkgImageBtn');

    toggleBtn?.addEventListener('click', () => {
      if (this.state.editingPackageId) {
        this.resetPackageForm();
        card?.classList.remove('hidden');
        return;
      }
      card?.classList.toggle('hidden');
    });

    cancelBtn?.addEventListener('click', () => {
      this.resetPackageForm();
    });

    fileInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await this.fileToCompressedDataUrl(file);
        this.setPackageImagePreview(compressed);
      } catch (err) {
        window.BVUI?.toast?.(err.message || 'Failed to process image.', 'error');
        fileInput.value = '';
      }
    });

    clearImgBtn?.addEventListener('click', () => {
      if (fileInput) fileInput.value = '';
      this.setPackageImagePreview('');
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('adminSavePkgBtn');
      if (saveBtn) saveBtn.disabled = true;

      const isEditing = Boolean(this.state.editingPackageId);
      const payload = {
        id: document.getElementById('pkgId').value.trim(),
        title: document.getElementById('pkgTitle').value.trim(),
        stateName: document.getElementById('pkgState').value.trim(),
        durationDays: Number(document.getElementById('pkgDays').value),
        durationNights: Number(document.getElementById('pkgNights').value),
        priceINR: Number(document.getElementById('pkgPrice').value),
        image: this.state.packageImageData || '',
        summary: document.getElementById('pkgSummary').value.trim(),
      };

      try {
        if (isEditing) {
          const { id: _ignored, ...updates } = payload;
          await this.apiFetch(`/admin/packages/${encodeURIComponent(this.state.editingPackageId)}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          window.BVUI?.toast?.('Package updated successfully.', 'success');
        } else {
          await this.apiFetch('/admin/packages', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          window.BVUI?.toast?.('Package created successfully.', 'success');
        }

        this.resetPackageForm();
        await this.loadPackages();
      } catch (err) {
        window.BVUI?.toast?.(err.message || 'Failed to save package.', 'error');
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  },

  async loadPackages() {
    try {
      const data = await this.apiFetch('/admin/packages');
      this.state.packages = data.packages || data.data || [];
    } catch (err) {
      this.state.packages = [];
      window.BVUI?.toast?.(err.message || 'Failed to load packages from database.', 'error');
    }
    this.renderPackagesTable(document.getElementById('adminPkgSearch')?.value || '');
  },

  async importSeedPackages() {
    const seeds = Array.isArray(window.BV_PACKAGES) ? window.BV_PACKAGES : [];
    if (!seeds.length) return;

    let imported = 0;
    for (const p of seeds) {
      const payload = {
        id: String(p.id || p.slug || '').trim() || undefined,
        title: String(p.title || '').trim(),
        stateName: String(p.stateName || p.destination || 'India').trim(),
        durationDays: Number(p.durationDays ?? 5),
        durationNights: Number(p.durationNights ?? 4),
        priceINR: Number(p.priceINR ?? p.basePricePerTraveler ?? 0),
        image: String(p.image || ''),
        summary: String(p.summary || `${p.title || 'Package'} itinerary`),
      };
      if (!payload.title) continue;
      try {
        await this.apiFetch('/admin/packages', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        imported += 1;
      } catch (err) {
        if (err.status !== 409) throw err;
      }
    }
    window.BVUI?.toast?.(`Imported ${imported} seed package(s) into MongoDB.`, 'success');
    await this.loadPackages();
  },

  resetDestinationForm() {
    const form = document.getElementById('adminCreateDestForm');
    const card = document.getElementById('addDestCard');
    const heading = card?.querySelector('h3');
    const saveBtn = document.getElementById('adminSaveDestBtn');
    const idInput = document.getElementById('destId');
    const fileInput = document.getElementById('destImageFile');

    this.state.editingDestinationId = null;
    form?.reset();
    if (fileInput) fileInput.value = '';
    this.setDestinationImagePreview('');
    if (idInput) idInput.disabled = false;
    if (heading) heading.textContent = 'Add New Destination';
    if (saveBtn) saveBtn.textContent = 'Save Destination';
    card?.classList.add('hidden');
  },

  startEditDestination(dest) {
    const card = document.getElementById('addDestCard');
    const heading = card?.querySelector('h3');
    const saveBtn = document.getElementById('adminSaveDestBtn');
    const idInput = document.getElementById('destId');
    const fileInput = document.getElementById('destImageFile');

    this.state.editingDestinationId = dest._id || dest.id;

    if (idInput) {
      idInput.value = dest.id || dest._id || '';
      idInput.disabled = true;
    }
    if (fileInput) fileInput.value = '';
    document.getElementById('destName').value = dest.name || '';
    document.getElementById('destState').value = dest.stateName || '';
    document.getElementById('destRegion').value = dest.region || 'North';
    document.getElementById('destCategory').value = dest.category || 'heritage';
    document.getElementById('destSummary').value = dest.summary || '';
    this.setDestinationImagePreview(dest.image || '');

    if (heading) heading.textContent = 'Edit Destination';
    if (saveBtn) saveBtn.textContent = 'Update Destination';
    card?.classList.remove('hidden');
    card?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  },

  async deleteDestination(destId) {
    const confirmed = window.confirm('Delete this destination? This action cannot be undone.');
    if (!confirmed) return;

    try {
      await this.apiFetch(`/admin/destinations/${encodeURIComponent(destId)}`, {
        method: 'DELETE',
      });
      window.BVUI?.toast?.('Destination deleted.', 'success');
      if (this.state.editingDestinationId === destId) {
        this.resetDestinationForm();
      }
      await this.loadDestinations();
    } catch (err) {
      window.BVUI?.toast?.(err.message || 'Failed to delete destination.', 'error');
    }
  },

  bindDestinationForm() {
    const toggleBtn = document.getElementById('toggleAddDestBtn');
    const cancelBtn = document.getElementById('cancelAddDestBtn');
    const card = document.getElementById('addDestCard');
    const form = document.getElementById('adminCreateDestForm');
    const fileInput = document.getElementById('destImageFile');
    const clearImgBtn = document.getElementById('clearDestImageBtn');

    toggleBtn?.addEventListener('click', () => {
      if (this.state.editingDestinationId) {
        this.resetDestinationForm();
        card?.classList.remove('hidden');
        return;
      }
      card?.classList.toggle('hidden');
    });

    cancelBtn?.addEventListener('click', () => {
      this.resetDestinationForm();
    });

    fileInput?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const compressed = await this.fileToCompressedDataUrl(file);
        this.setDestinationImagePreview(compressed);
      } catch (err) {
        window.BVUI?.toast?.(err.message || 'Failed to process image.', 'error');
        fileInput.value = '';
      }
    });

    clearImgBtn?.addEventListener('click', () => {
      if (fileInput) fileInput.value = '';
      this.setDestinationImagePreview('');
    });

    form?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const saveBtn = document.getElementById('adminSaveDestBtn');
      if (saveBtn) saveBtn.disabled = true;

      const isEditing = Boolean(this.state.editingDestinationId);
      const payload = {
        id: document.getElementById('destId').value.trim(),
        name: document.getElementById('destName').value.trim(),
        stateName: document.getElementById('destState').value.trim(),
        region: document.getElementById('destRegion').value,
        category: document.getElementById('destCategory').value,
        image: this.state.destinationImageData || '',
        summary: document.getElementById('destSummary').value.trim(),
      };

      try {
        if (isEditing) {
          const { id: _ignored, ...updates } = payload;
          await this.apiFetch(`/admin/destinations/${encodeURIComponent(this.state.editingDestinationId)}`, {
            method: 'PUT',
            body: JSON.stringify(updates),
          });
          window.BVUI?.toast?.('Destination updated successfully.', 'success');
        } else {
          await this.apiFetch('/admin/destinations', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
          window.BVUI?.toast?.('Destination created successfully.', 'success');
        }

        this.resetDestinationForm();
        await this.loadDestinations();
      } catch (err) {
        window.BVUI?.toast?.(err.message || 'Failed to save destination.', 'error');
      } finally {
        if (saveBtn) saveBtn.disabled = false;
      }
    });
  },

  async loadDestinations() {
    try {
      const data = await this.apiFetch('/admin/destinations');
      this.state.destinations = data.destinations || data.data || [];
    } catch (err) {
      this.state.destinations = [];
      window.BVUI?.toast?.(err.message || 'Failed to load destinations from database.', 'error');
    }
    this.renderDestinationsTable(document.getElementById('adminDestSearch')?.value || '');
  },

  async importSeedDestinations() {
    const seeds = Array.isArray(window.BV_DESTINATIONS) ? window.BV_DESTINATIONS : [];
    if (!seeds.length) return;

    let imported = 0;
    for (const d of seeds) {
      const payload = {
        id: String(d.id || d.slug || '').trim() || undefined,
        name: String(d.name || d.title || '').trim(),
        stateName: String(d.stateName || d.state || 'India').trim(),
        region: String(d.region || 'North').trim(),
        category: String(d.category || 'heritage').trim(),
        image: String(d.image || ''),
        summary: String(d.summary || ''),
      };
      if (!payload.name) continue;
      try {
        await this.apiFetch('/admin/destinations', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        imported += 1;
      } catch (err) {
        if (err.status !== 409) throw err;
      }
    }
    window.BVUI?.toast?.(`Imported ${imported} seed destination(s) into MongoDB.`, 'success');
    await this.loadDestinations();
  },

  renderDestinationsTable(search) {
    const mount = document.getElementById('adminDestinationsTable');
    if (!mount) return;
    const q = (search || '').trim().toLowerCase();
    const source = Array.isArray(this.state.destinations) ? this.state.destinations : [];
    const list = source.filter((d) =>
      !q ||
      String(d.name || '').toLowerCase().includes(q) ||
      String(d.stateName || '').toLowerCase().includes(q) ||
      String(d.region || '').toLowerCase().includes(q) ||
      String(d.id || d._id || '').toLowerCase().includes(q)
    );

    if (!list.length) {
      const hasSeeds = Array.isArray(window.BV_DESTINATIONS) && window.BV_DESTINATIONS.length > 0;
      mount.innerHTML = `
        <div class="state-box">
          <h3>${q ? 'No matching destinations' : 'No destinations in MongoDB yet'}</h3>
          <p>${q ? 'Clear your search query to view all saved destinations.' : 'Add a destination above or import the seed catalog into MongoDB so nothing disappears.'}</p>
          ${!q && hasSeeds ? '<button type="button" id="importSeedDestsBtn" class="btn btn-outline mt-3">Import Seed Destinations</button>' : ''}
        </div>
      `;
      document.getElementById('importSeedDestsBtn')?.addEventListener('click', () => this.importSeedDestinations());
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Image</th>
              <th>Destination</th>
              <th>State / UT</th>
              <th>Region</th>
              <th>Category</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((d) => {
              const destId = d._id || d.id || '';
              const displayId = d.id || d._id || '';
              const statusLabel = d.isActive === false ? 'inactive' : 'active';
              const thumb = d.image
                ? `<img src="${window.BVUI.escapeHTML(d.image)}" alt="${window.BVUI.escapeHTML(d.name || 'Destination')}" style="width:60px;height:40px;object-fit:cover;border-radius:4px" />`
                : '—';
              return `
                <tr>
                  <td><code>${window.BVUI.escapeHTML(String(displayId))}</code></td>
                  <td>${thumb}</td>
                  <td><strong>${window.BVUI.escapeHTML(d.name || '—')}</strong></td>
                  <td>${window.BVUI.escapeHTML(d.stateName || '—')}</td>
                  <td>${window.BVUI.escapeHTML(d.region || '—')}</td>
                  <td>${window.BVUI.escapeHTML(d.category || '—')}</td>
                  <td><span class="badge badge-neutral">${window.BVUI.escapeHTML(statusLabel)}</span></td>
                  <td>
                    <div class="flex gap-2">
                      <button type="button" class="btn btn-outline btn-sm js-edit-dest" data-dest-id="${window.BVUI.escapeHTML(String(destId))}">Edit</button>
                      <button type="button" class="btn btn-outline btn-sm js-delete-dest" data-dest-id="${window.BVUI.escapeHTML(String(destId))}">Delete</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    mount.querySelectorAll('.js-edit-dest').forEach((btn) => {
      btn.addEventListener('click', () => {
        const destId = btn.getAttribute('data-dest-id');
        const dest = source.find((item) => String(item._id || item.id) === destId);
        if (dest) this.startEditDestination(dest);
      });
    });

    mount.querySelectorAll('.js-delete-dest').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const destId = btn.getAttribute('data-dest-id');
        if (destId) await this.deleteDestination(destId);
      });
    });
  },

  async loadBookings() {
    const mount = document.getElementById('adminBookingsTable');
    if (!mount) return;

    const query = this.state.bookingStatusFilter
      ? `?status=${encodeURIComponent(this.state.bookingStatusFilter)}`
      : '';

    try {
      const data = await this.apiFetch(`/admin/bookings${query}`);
      this.state.bookings = data.bookings || [];
      this.renderBookingsTable();
      this.renderCancellationsTable();
    } catch (err) {
      mount.innerHTML = window.BVComponents.errorState('adminRetryBookingsBtn');
      document.getElementById('adminRetryBookingsBtn')?.addEventListener('click', () => this.loadBookings());
    }
  },

  renderBookingsTable() {
    const mount = document.getElementById('adminBookingsTable');
    if (!mount) return;

    const rows = this.state.bookings;
    if (!rows.length) {
      mount.innerHTML = window.BVComponents.emptyState(
        'No bookings found',
        'Reservations matching the selected filter will appear here.'
      );
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Traveler</th>
              <th>Departure</th>
              <th>Total (INR)</th>
              <th>Status</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((b) => {
              const id = b._id || b.id;
              const ref = b.bookingRef || b.ref || String(id).slice(-8).toUpperCase();
              const traveler = b.userId?.email || b.userId?.name || 'Traveler';
              const depLabel = b.departureId?.departureDate
                ? window.BVUI.formatDateIN(b.departureId.departureDate)
                : (b.departureCode || '—');
              const amount = b.totalINR ?? b.estimatedTotalINR ?? 0;
              const status = b.status || 'pending';

              return `
                <tr>
                  <td><strong>${window.BVUI.escapeHTML(ref)}</strong></td>
                  <td>${window.BVUI.escapeHTML(traveler)}</td>
                  <td>${window.BVUI.escapeHTML(depLabel)}</td>
                  <td class="currency-amount">${window.BVUI.formatINR(amount)}</td>
                  <td><span class="badge badge-neutral">${window.BVUI.escapeHTML(status)}</span></td>
                  <td>
                    <select class="form-control form-control-sm js-booking-status" data-booking-id="${window.BVUI.escapeHTML(String(id))}">
                      ${['pending', 'confirmed', 'cancellation_requested', 'cancelled'].map((s) => `
                        <option value="${s}" ${s === status ? 'selected' : ''}>${s}</option>
                      `).join('')}
                    </select>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    mount.querySelectorAll('.js-booking-status').forEach((select) => {
      select.addEventListener('change', async (e) => {
        const bookingId = e.target.getAttribute('data-booking-id');
        const nextStatus = e.target.value;
        try {
          await this.apiFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/status`, {
            method: 'PATCH',
            body: JSON.stringify({ status: nextStatus }),
          });
          await this.loadBookings();
        } catch (err) {
          window.BVUI?.toast?.(err.message || 'Failed to update booking status', 'error');
        }
      });
    });
  },

  renderCancellationsTable() {
    const mount = document.getElementById('adminCancelsTable');
    if (!mount) return;

    const cancels = this.state.bookings.filter(
      (b) => b.status === 'cancellation_requested' || b.status === 'cancelled'
    );

    if (!cancels.length) {
      mount.innerHTML = window.BVComponents.emptyState(
        'No cancellation requests',
        'Pending or processed cancellation requests will appear here.'
      );
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Traveler</th>
              <th>Reason</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${cancels.map((b) => {
              const id = b._id || b.id;
              const ref = b.bookingRef || b.ref || String(id).slice(-8).toUpperCase();
              const traveler = b.userId?.email || b.userId?.name || 'Traveler';
              return `
                <tr>
                  <td><strong>${window.BVUI.escapeHTML(ref)}</strong></td>
                  <td>${window.BVUI.escapeHTML(traveler)}</td>
                  <td>${window.BVUI.escapeHTML(b.cancellationReason || b.reason || '—')}</td>
                  <td><span class="badge badge-warning">${window.BVUI.escapeHTML(b.status)}</span></td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
  },

  async loadUsers() {
    if (!this.isSuperuser(this.state.role)) return;
    const mount = document.getElementById('adminUsersTable');
    if (!mount) return;

    try {
      const data = await this.apiFetch('/admin/users');
      this.state.users = data.users || [];
      this.renderUsersTable();
    } catch (err) {
      mount.innerHTML = window.BVComponents.errorState('adminRetryUsersBtn');
      document.getElementById('adminRetryUsersBtn')?.addEventListener('click', () => this.loadUsers());
    }
  },

  renderUsersTable() {
    const mount = document.getElementById('adminUsersTable');
    if (!mount) return;

    const users = this.state.users;
    if (!users.length) {
      mount.innerHTML = window.BVComponents.emptyState('No users found', 'Registered accounts will appear here.');
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Current Role</th>
              <th>Change Role</th>
            </tr>
          </thead>
          <tbody>
            ${users.map((u) => {
              const id = u._id || u.id;
              const role = this.normalizeRole(u.role || 'user');
              return `
                <tr>
                  <td><strong>${window.BVUI.escapeHTML(u.name || '—')}</strong></td>
                  <td>${window.BVUI.escapeHTML(u.email || '—')}</td>
                  <td><span class="badge badge-neutral">${window.BVUI.escapeHTML(role)}</span></td>
                  <td>
                    <select class="form-control form-control-sm js-user-role" data-user-id="${window.BVUI.escapeHTML(String(id))}">
                      ${['user', 'staff', 'superuser'].map((r) => `
                        <option value="${r}" ${r === role ? 'selected' : ''}>${r}</option>
                      `).join('')}
                    </select>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    mount.querySelectorAll('.js-user-role').forEach((select) => {
      select.addEventListener('change', async (e) => {
        const userId = e.target.getAttribute('data-user-id');
        const nextRole = e.target.value;
        try {
          await this.apiFetch(`/admin/users/${encodeURIComponent(userId)}/role`, {
            method: 'PATCH',
            body: JSON.stringify({ role: nextRole }),
          });
          await this.loadUsers();
        } catch (err) {
          window.BVUI?.toast?.(err.message || 'Failed to update role', 'error');
        }
      });
    });
  },

  renderPackagesTable(search) {
    const mount = document.getElementById('adminPackagesTable');
    if (!mount) return;
    const q = (search || '').trim().toLowerCase();
    const source = Array.isArray(this.state.packages) ? this.state.packages : [];
    const list = source.filter((p) =>
      !q ||
      String(p.title || '').toLowerCase().includes(q) ||
      String(p.stateName || '').toLowerCase().includes(q) ||
      String(p.id || p._id || '').toLowerCase().includes(q)
    );

    if (!list.length) {
      const hasSeeds = Array.isArray(window.BV_PACKAGES) && window.BV_PACKAGES.length > 0;
      mount.innerHTML = `
        <div class="state-box">
          <h3>${q ? 'No matching packages' : 'No packages in MongoDB yet'}</h3>
          <p>${q ? 'Clear your search query to view all saved packages.' : 'Add a package above or import the seed catalog into MongoDB so nothing disappears.'}</p>
          ${!q && hasSeeds ? '<button type="button" id="importSeedPkgsBtn" class="btn btn-outline mt-3">Import Seed Packages</button>' : ''}
        </div>
      `;
      document.getElementById('importSeedPkgsBtn')?.addEventListener('click', () => this.importSeedPackages());
      return;
    }

    mount.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Image</th>
              <th>Package</th>
              <th>State / UT</th>
              <th>Duration</th>
              <th>Price (INR)</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((p) => {
              const pkgId = p._id || p.id || '';
              const displayId = p.id || p._id || '';
              const statusLabel = p.status || (p.isActive === false ? 'inactive' : 'active');
              const thumb = p.image
                ? `<img src="${window.BVUI.escapeHTML(p.image)}" alt="${window.BVUI.escapeHTML(p.title || 'Package')}" style="width:60px;height:40px;object-fit:cover;border-radius:4px" />`
                : '—';
              return `
                <tr>
                  <td><code>${window.BVUI.escapeHTML(String(displayId))}</code></td>
                  <td>${thumb}</td>
                  <td><strong>${window.BVUI.escapeHTML(p.title || '—')}</strong></td>
                  <td>${window.BVUI.escapeHTML(p.stateName || '—')}</td>
                  <td>${p.durationDays ?? 0}D / ${p.durationNights ?? 0}N</td>
                  <td class="currency-amount">${window.BVUI.formatINR(p.priceINR ?? 0)}</td>
                  <td><span class="badge badge-neutral">${window.BVUI.escapeHTML(statusLabel)}</span></td>
                  <td>
                    <div class="flex gap-2">
                      <button type="button" class="btn btn-outline btn-sm js-edit-pkg" data-pkg-id="${window.BVUI.escapeHTML(String(pkgId))}">Edit</button>
                      <button type="button" class="btn btn-outline btn-sm js-delete-pkg" data-pkg-id="${window.BVUI.escapeHTML(String(pkgId))}">Delete</button>
                    </div>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;

    mount.querySelectorAll('.js-edit-pkg').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pkgId = btn.getAttribute('data-pkg-id');
        const pkg = source.find((item) => String(item._id || item.id) === pkgId);
        if (pkg) this.startEditPackage(pkg);
      });
    });

    mount.querySelectorAll('.js-delete-pkg').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pkgId = btn.getAttribute('data-pkg-id');
        if (pkgId) await this.deletePackage(pkgId);
      });
    });
  },
};