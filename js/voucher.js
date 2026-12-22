/**
 * Digital Travel Voucher Controller
 * Print-friendly voucher with QR placeholder.
 * Safety rule: A cancelled booking MUST NEVER be represented as a valid voucher.
 */
window.BVVoucher = {
  init() {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get('ref');
    const simulatedCancelled = params.get('status') === 'cancelled';
    const mount = document.getElementById('voucherMount');
    if (!mount) return;
    const t = (k) => window.BVi18n.t(k);

    const record = window.BVDataService.getPreviewRequests().find((r) => r.ref === ref) ||
      window.BVDataService.getPreviewRequests()[0] || {
        ref: 'SAMPLE-PREVIEW-001',
        packageId: 'PKG-KL-002',
        packageTitle: 'Kerala Backwaters & Munnar Mist (Sample Layout)',
        stateName: 'Kerala',
        departureDate: '',
        travelers: { adults: 2, children: 0, infants: 0 },
        estimatedTotalINR: 39812,
        leadFirstName: 'Sample Guest',
        status: 'preview_only'
      };

    const isCancelled = simulatedCancelled || record.status === 'cancelled';
    const pkg = (window.BV_PACKAGES || []).find((p) => p.id === record.packageId);
    const included = (pkg && pkg.included) || ['Curated stay blueprint', 'Daily breakfast estimate', 'Transfer support placeholder'];

    mount.innerHTML = `
      <div class="flex items-center justify-between flex-wrap gap-3 mb-6 no-print" style="max-width:840px;margin-inline:auto">
        <div>
          <span class="badge badge-purple">${t('voucher.previewStamp')}</span>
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
            <span class="badge ${isCancelled ? 'badge-error' : 'badge-warning'}" style="margin-top:6px">
              ${isCancelled ? 'CANCELLED / INVALID' : 'PREVIEW ONLY · NOT CONFIRMED'}
            </span>
          </div>
        </div>

        <div class="voucher-body">
          ${isCancelled ? `
            <div class="voucher-invalid-stamp" role="alert">
              ${t('voucher.invalidStamp')}
            </div>
          ` : `
            <div class="alert alert-warning mb-6">
              ${window.BVUI.icons.info}
              <span>${t('voucher.previewStamp')} — Valid vouchers are generated only by the live backend server after confirmed payment and reservation approval.</span>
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
              <h4>${t('voucher.emergencyContact')}</h4>
              <p class="mt-1" style="font-size:13px">${t('contact.placeholderPhone')} · ${t('contact.placeholderEmail')}</p>
              <p class="mt-2 form-hint">${t('voucher.qrNote')}</p>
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
      window.BVUI.toast('PDF export connects to GET /api/vouchers/:id in production. Use Print → Save as PDF in preview mode.', 'info', 4500);
    });
  }
};
