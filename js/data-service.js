window.BVDataService = {
  isMock() {
    return window.BV_CONFIG.apiMode !== 'api';
  },

  async getStates() {
    return window.BV_STATES || [];
  },

  normalizePackage(raw) {
    if (!raw) return null;
    const priceINR = Number(
      raw.priceINR ?? raw.basePricePerTraveler ?? raw.startingPrice ?? raw.price ?? 0
    ) || 0;
    const images = Array.isArray(raw.images) && raw.images.length
      ? raw.images
      : (raw.image ? [raw.image] : ['assets/images/rajasthan.jpg']);

    return {
      ...raw,
      id: raw.id || String(raw._id || ''),
      stateName: raw.stateName || raw.destination || raw.state || 'India',
      region: String(raw.region || 'north').toLowerCase(),
      category: raw.category || 'heritage',
      durationDays: Number(raw.durationDays ?? 5),
      durationNights: Number(raw.durationNights ?? 4),
      priceINR,
      basePricePerTraveler: raw.basePricePerTraveler ?? priceINR,
      images,
    };
  },

  async fetchApiPackageById(id) {
    const baseUrl = window.BV_CONFIG?.apiBaseUrl || '/api';
    try {
      const res = await fetch(`${baseUrl}/packages/${encodeURIComponent(id)}`);
      if (!res.ok) return null;
      const data = await res.json().catch(() => null);
      const doc = data?.package || data?.data || data;
      return doc ? this.normalizePackage(doc) : null;
    } catch {
      return null;
    }
  },

  async getDestinations(filters = {}) {
    if (!this.isMock()) {
      return window.BVApi.getDestinations(filters);
    }
    let list = [...(window.BV_DESTINATIONS || [])];
    if (filters.region && filters.region !== 'all') {
      list = list.filter((d) => d.region === filters.region);
    }
    if (filters.state && filters.state !== 'all') {
      list = list.filter((d) => d.stateCode === filters.state);
    }
    if (filters.category && filters.category !== 'all') {
      list = list.filter((d) => d.category === filters.category);
    }
    if (filters.query) {
      const q = filters.query.trim().toLowerCase();
      list = list.filter((d) =>
        d.name.toLowerCase().includes(q) ||
        d.stateName.toLowerCase().includes(q) ||
        d.region.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q)
      );
    }
    return { items: list, total: list.length, isSampleData: true };
  },

  async getPackages(filters = {}) {
    if (!this.isMock()) {
      const res = await window.BVApi.getPackages(filters);
      const items = (res?.items || res?.packages || []).map((p) => this.normalizePackage(p));
      return { ...res, items };
    }
    let list = [...(window.BV_PACKAGES || [])];

    if (filters.query) {
      const q = filters.query.trim().toLowerCase();
      list = list.filter((p) =>
        p.title.toLowerCase().includes(q) ||
        p.stateName.toLowerCase().includes(q) ||
        p.region.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    }
    if (filters.region && filters.region !== 'all') {
      list = list.filter((p) => p.region === filters.region);
    }
    if (filters.state && filters.state !== 'all') {
      list = list.filter((p) => p.stateCode === filters.state);
    }
    if (filters.category && filters.category !== 'all') {
      list = list.filter((p) => p.category === filters.category);
    }
    if (filters.type && filters.type !== 'all') {
      list = list.filter((p) => p.type === filters.type);
    }
    if (filters.budget && filters.budget !== 'all') {
      const range = window.BV_CONFIG.budgetRanges.find((r) => r.id === filters.budget);
      if (range) {
        list = list.filter((p) => p.priceINR >= range.min && p.priceINR <= range.max);
      }
    }
    if (filters.duration && filters.duration !== 'all') {
      const range = window.BV_CONFIG.durationRanges.find((r) => r.id === filters.duration);
      if (range) {
        list = list.filter((p) => p.durationDays >= range.min && p.durationDays <= range.max);
      }
    }

    switch (filters.sort) {
      case 'price-asc':
        list.sort((a, b) => a.priceINR - b.priceINR);
        break;
      case 'price-desc':
        list.sort((a, b) => b.priceINR - a.priceINR);
        break;
      case 'duration':
        list.sort((a, b) => a.durationDays - b.durationDays);
        break;
      default:
        list.sort((a, b) => (b.popularScore || 0) - (a.popularScore || 0));
    }

    return { items: list.map((p) => this.normalizePackage(p)), total: list.length, isSampleData: true };
  },

  async getPackageById(id) {
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(String(id || ''));

  if (isObjectId) {
    const directPkg = await this.fetchApiPackageById(id);
    if (directPkg) return directPkg;
  }

  if (!this.isMock()) {
    try {
      const apiPkg = await window.BVApi.getPackageById(id);
      const normalized = this.normalizePackage(apiPkg?.package || apiPkg?.data || apiPkg);
      if (normalized && (normalized.title || normalized.priceINR > 0)) {
        return normalized;
      }
    } catch {
      // Fall through to direct fetch / seed catalog
    }
  }

  if (!isObjectId) {
    const directPkg = await this.fetchApiPackageById(id);
    if (directPkg) return directPkg;
  }

  const pkg = (window.BV_PACKAGES || []).find(
    (p) => p.id === id || String(p._id) === String(id)
  );
  if (pkg) return { ...this.normalizePackage(pkg), isSampleData: true };

  return null;
}, 


  calculateEstimateINR(pkg, adults = 2, children = 0, infants = 0) {
    const unit = pkg
      ? Number(pkg.priceINR ?? pkg.basePricePerTraveler ?? pkg.startingPrice ?? 0) || 0
      : 0;
    const adultSubtotal = unit * Math.max(1, Number(adults) || 1);
    const childSubtotal = Math.round(unit * 0.65) * Math.max(0, Number(children) || 0);
    const infantSubtotal = 0; // Infants complimentary in illustrative calculation
    const baseTotal = adultSubtotal + childSubtotal + infantSubtotal;
    const serviceFee = Math.round(baseTotal * 0.02);
    const discount = baseTotal >= 20000 ? Math.round(baseTotal * 0.05) : 0;
    const taxable = Math.max(0, baseTotal + serviceFee - discount);
    const gst = Math.round(taxable * 0.05);
    const estimatedTotal = taxable + gst;
    return {
      unit,
      adults,
      children,
      infants,
      adultSubtotal,
      childSubtotal,
      infantSubtotal,
      baseTotal,
      serviceFee,
      discount,
      gst,
      estimatedTotal,
      authoritative: false // Client estimates are NEVER authoritative
    };
  },

  savePreviewRequest(requestRecord) {
    const existing = window.BVStorage.get(window.BV_CONFIG.storageKeys.previewRequests, []);
    const safeSummary = {
      ref: requestRecord.ref,
      packageId: requestRecord.packageId,
      packageTitle: requestRecord.packageTitle,
      destinationName: requestRecord.destinationName,
      stateName: requestRecord.stateName,
      departureDate: requestRecord.departureDate,
      travelers: requestRecord.travelers,
      estimatedTotalINR: requestRecord.estimatedTotalINR,
      status: 'pending_backend_confirmation',
      leadFirstName: (requestRecord.leadName || 'Guest').split(' ')[0],
      createdAt: new Date().toISOString(),
      isPreview: true
    };
    existing.unshift(safeSummary);
    window.BVStorage.set(window.BV_CONFIG.storageKeys.previewRequests, existing.slice(0, 20));
    return safeSummary;
  },

  getPreviewRequests() {
    return window.BVStorage.get(window.BV_CONFIG.storageKeys.previewRequests, []);
  },

  savePreviewCancellation(entry) {
    const list = window.BVStorage.get(window.BV_CONFIG.storageKeys.previewCancellations, []);
    const record = {
      id: `CXL-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      bookingRef: entry.bookingRef,
      reason: entry.reason,
      status: 'cancellation_requested',
      submittedAt: new Date().toISOString()
    };
    list.unshift(record);
    window.BVStorage.set(window.BV_CONFIG.storageKeys.previewCancellations, list.slice(0, 20));
    return record;
  },

  getPreviewCancellations() {
    return window.BVStorage.get(window.BV_CONFIG.storageKeys.previewCancellations, []);
  }
};