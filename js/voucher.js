/**
 * Digital Travel Voucher Controller
 * Print-friendly voucher with QR placeholder.
 * Safety rule: A cancelled booking MUST NEVER be represented as a valid voucher.
 */
window.BVVoucher = {
  normalizeRecord(raw, fallbackRef = 'PENDING') {
    const doc = raw?.voucher || raw?.booking || raw?.data || raw || {};
    const status = String(doc.status || 'reserved').toLowerCase();
    const isCancelled = ['cancelled', 'void'].includes(status);

    const travelersObj =
      doc.travelers && !Array.isArray(doc.travelers)
        ? doc.travelers
        : {
            adults: Array.isArray(doc.travelers) ? doc.travelers.length || 2 : 2,
            children: 0,
            infants: 0,
          };

    const rawAmount =
      doc.estimatedTotalINR ??
      doc.totalINR ??
      doc.totalAmountINR ??
      doc.totalAmount ??
      doc.totalPrice ??
      doc.grandTotal ??
      doc.amountINR ??
      doc.amount ??
      doc.price ??
      0;

    return {
      ref: doc.ref || doc.reference || doc.bookingRef || doc.code || doc._id || doc.id || fallbackRef,
      bookingId: doc._id || doc.id || '',
      packageId:
        doc.packageId ||
        doc.departure?.packageId?._id ||
        doc.departure?.packageId ||
        doc.departureId?.packageId?._id ||
        doc.departureId?.packageId ||
        'PKG-KL-002',
      packageTitle:
        doc.packageTitle ||
        doc.package?.title ||
        doc.departure?.packageId?.title ||
        doc.departureId?.packageId?.title ||
        'Travel Package',
      stateName:
        doc.stateName ||
        doc.destination ||
        doc.package?.stateName ||
        doc.departure?.packageId?.stateName ||
        doc.departureId?.packageId?.stateName ||
        'India',
      departureDate:
        doc.departureDate ||
        doc.departure?.departureDate ||
        doc.departureId?.departureDate ||
        '',
      travelers: travelersObj,
      estimatedTotalINR: Number(rawAmount) || 0,
      leadFirstName:
        doc.leadFirstName ||
        doc.leadName ||
        doc.leadTraveler?.fullName ||
        doc.travelers?.[0]?.fullName ||
        'Guest',
      status,
      isCancelled,
      included: Array.isArray(doc.included) ? doc.included : null,
    };
  },

  async resolveRecord(ref) {
    const sessionLast = window.BVStorage?.getSession?.('bv_last_request', null);
    const savedList = window.BVDataService?.getPreviewRequests?.() || [];
    const savedMatch =
      savedList.find((r) => [r.ref, r.id, r._id].includes(ref)) || savedList[0];

    if (window.BVDataService && !window.BVDataService.isMock() && ref && window.BVApi) {
      const lookups = [
        () => (typeof window.BVApi.getVoucher === 'function' ? window.BVApi.getVoucher(ref) : null),
        () => (typeof window.BVApi.getBookingById === 'function' ? window.BVApi.getBookingById(ref) : null),
      ];

      for (const fn of lookups) {
        try {
          const res = await fn();
          if (res && (res._id || res.id || res.booking || res.voucher || res.data)) {
            return this.normalizeRecord(res, ref);
          }
        } catch {
          // Try next endpoint or session fallback
        }
      }
    }

    const sessionMatches =
      sessionLast &&
      (!ref ||
        [sessionLast.ref, sessionLast.reference, sessionLast.bookingRef, sessionLast.id, sessionLast._id].includes(ref));

    if (sessionMatches) {
      return this.normalizeRecord(sessionLast, ref || 'PENDING');
    }

    if (savedMatch) {
      return this.normalizeRecord(savedMatch, ref || savedMatch.ref);
    }

    return this.normalizeRecord(
      {
        ref: ref || 'PENDING',
        packageId: 'PKG-KL-002',
        packageTitle: 'Travel Package',
        stateName: 'India',
        departureDate: '',
        travelers: { adults: 2, children: 0, infants: 0 },
        estimatedTotalINR: 0,
        leadFirstName: 'Guest',
        status: 'reserved',
      },
      ref || 'PENDING'
    );
  },

  async init() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    const simulatedCancelled = params.get('status') === 'cancelled';
    const mount = document.getElementById('voucherMount');
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);

    const record = await this.resolveRecord(ref);
    const isCancelled = simulatedCancelled || record.isCancelled;

    let pkg = (window.BV_PACKAGES || []).find((p) => p.id === record.packageId);
    if (!pkg && record.packageId && window.BVDataService?.getPackageById) {
      try {
        pkg = await window.BVDataService.getPackageById(record.packageId);
      } catch {
        pkg = null;
      }
    }

    const included =
      record.included ||
      (pkg && pkg.included) || [
        'Curated stay blueprint',
        'Daily breakfast estimate',
        'Transfer support placeholder',
      ];

    const statusLabel = String(record.status || 'RESERVED').toUpperCase();
    const statusBadgeClass = isCancelled ? 'badge-error' : 'badge-success';
    const statusBadgeText = isCancelled ? 'CANCELLED / INVALID' : statusLabel;

    mount.innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-3 mb-6 no-print" style="max-width:840px;margin-inline:auto">
        <div>
          <span class="badge ${isCancelled ? 'badge-error' : 'badge-purple'}">${isCancelled ? 'Cancelled' : 'Reservation Voucher'}</span>
        </div>
        <div class="flex gap-2 flex-wrap">
          <button type="button" class="btn btn-primary btn-sm" id="btnPrintVoucher">${t('common.print')}</button>
          <button type="button" class="btn btn-outline btn-sm" id="btnPdfVoucher">${t('common.downloadPdf')}</button>
        </div>
      </div>

      <article class="voucher-sheet">
        <div class="voucher-header">
          <div>
            <img src="assets/logo/logo-light.svg" alt="BharatVoyage" width="175" height="35" />
            <div style="font-size:12px;color:#CBD3E8;margin-top:6px">${t('voucher.title')}</div>
          </div>
          <div class="text-end">
            <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#C4B9FF">${t('voucher.verificationCode')}</div>
            <div style="font-size:20px;font-weight:700">${window.BVUI.escapeHTML(record.ref)}</div>
            <span class="badge ${statusBadgeClass}" style="margin-top:6px">
              ${window.BVUI.escapeHTML(statusBadgeText)}
            </span>
          </div>
        </div>

        <div class="voucher-body">
          ${isCancelled ? `
            <div class="voucher-invalid-stamp" role="alert">
              ${t('voucher.invalidStamp')}
            </div>
          ` : `
            <div class="alert alert-success mb-6">
              ${window.BVUI.icons.check}
              <span>Reservation reference <strong>${window.BVUI.escapeHTML(record.ref)}</strong> is recorded.</span>
            </div>
          `}

          <div class="voucher-meta-grid">
            <div><div class="form-hint">${t('voucher.guestName')}</div><strong>${window.BVUI.escapeHTML(record.leadFirstName || 'Guest')}</strong></div>
            <div><div class="form-hint">${t('voucher.destination')}</div><strong>${window.BVUI.escapeHTML(record.stateName || 'India')}</strong></div>
            <div><div class="form-hint">${t('voucher.travelDates')}</div><strong>${window.BVUI.formatDateIN(record.departureDate)}</strong></div>
            <div><div class="form-hint">${t('voucher.package')}</div><strong>${window.BVUI.escapeHTML(record.packageTitle)}</strong></div>
            <div><div class="form-hint">${t('voucher.travelers')}</div><strong>${record.travelers?.adults || 2} Adults${record.travelers?.children ? `, ${record.travelers.children} Children` : ''}</strong></div>
            <div><div class="form-hint">Est. Amount (INR)</div><strong class="currency-amount">${window.BVUI.formatINR(record.estimatedTotalINR)}</strong></div>
          </div>

          <h4 class="mb-3">${t('voucher.includedServices')}</h4>
          <ul class="inclusion-list">
            ${included.map((i) => `<li>${window.BVUI.icons.check} <span>${window.BVUI.escapeHTML(i)}</span></li>`).join('')}
          </ul>

         <div class="voucher-qr-row">
  <div style="flex:1;min-width:220px">
    <h4>24×7 Reservation Support</h4>
    <p class="mt-1" style="font-size:13px">+91 98XXX XXXXX · reservations@bharatvoyage.in</p>
    <p class="mt-2 form-hint">QR code encodes your reservation reference for check-in.</p>
  </div>
  <div>
    ${isCancelled ? '<div class="badge badge-error" style="padding:14px 18px">VOID</div>' : window.BVUI.renderQRPlaceholder(record.ref)}
  </div>
</div>
        </div>
      </article>
    `;

    document.getElementById('btnPrintVoucher')?.addEventListener('click', () => window.print());
    document.getElementById('btnPdfVoucher')?.addEventListener('click', () => {
      window.BVUI.toast('Use Print → Save as PDF to save this voucher.', 'info', 4000);
    });
  }
};