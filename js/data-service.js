/**
 * Data Service Layer
 * Cleanly separates live API mode from illustrative mock seed catalog adapters.
 * Never presents mock data as live seat availability or a real payment confirmation.
 */
window.BVDataService = {
  isMock() {
    return window.BV_CONFIG.apiMode !== 'api';
  },

  async getStates() {
    return window.BV_STATES || [];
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
      return window.BVApi.getPackages(filters);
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

    return { items: list, total: list.length, isSampleData: true };
  },

  async getPackageById(id) {
    if (!this.isMock()) {
      return window.BVApi.getPackageById(id);
    }
    const pkg = (window.BV_PACKAGES || []).find((p) => p.id === id);
    if (pkg) return { ...pkg, isSampleData: true };
    // Allow destination IDs to link seamlessly to matching package or synthesize honest preview
    const byDest = (window.BV_PACKAGES || []).find((p) => p.destinationId === id);
    if (byDest) return { ...byDest, isSampleData: true };
    const dest = (window.BV_DESTINATIONS || []).find((d) => d.id === id);
    if (!dest) return null;
    return {
      id: `PREVIEW-${dest.id.toUpperCase()}`,
      destinationId: dest.id,
      title: `${dest.name} Curated Experience`,
      stateCode: dest.stateCode,
      stateName: dest.stateName,
      region: dest.region,
      category: dest.category,
      type: 'family',
      durationDays: dest.durationDays,
      durationNights: Math.max(1, dest.durationDays - 1),
      priceINR: dest.startingPrice,
      pricingBasis: 'perPerson',
      sampleRating: dest.sampleRating,
      availabilityStatus: 'check_availability',
      isSampleData: true,
      images: [dest.image, 'assets/images/rajasthan.jpg', 'assets/images/darjeeling.jpg'],
      description: `${dest.summary} This illustrative itinerary shell is prepared to sync directly with live backend package inventory for ${dest.name}, ${dest.stateName}.`,
      accommodation: 'Curated hotel category options retrieved from backend API during live booking.',
      transportation: 'Private/shared regional transfers configurable once connected to backend.',
      departureNote: `Best travel season: ${dest.bestSeason}. Live departure dates require backend verification.`,
      capacityNote: 'Capacity and room allocation verified by live server inventory.',
      included: ['Illustrative accommodation estimate', 'Breakfast basis', 'Local sightseeing blueprint', 'Regional support contact placeholder'],
      excluded: ['Airfare/train tickets', 'Monument entry fees', 'Personal expenses & GST'],
      itinerary: Array.from({ length: dest.durationDays }, (_, idx) => ({
        day: idx + 1,
        title: idx === 0 ? `Arrive in ${dest.name}` : idx === dest.durationDays - 1 ? `Departure from ${dest.name}` : `Explore ${dest.name} Highlights (Day ${idx + 1})`,
        detail: idx === 0
          ? `Arrive and settle into ${dest.name}, ${dest.stateName}. Enjoy a relaxed local orientation.`
          : idx === dest.durationDays - 1
          ? `Morning leisure, local craft shopping, and onward departure transfer.`
          : `Sample curated sightseeing day covering key cultural, scenic, and heritage landmarks across ${dest.name}.`
      })),
      faqs: [
        { q: 'Is this a confirmed live package?', a: 'No. This preview is generated from the Pan-India seed catalog. Live availability must come from GET /api/packages/:id.' }
      ]
    };
  },

  calculateEstimateINR(pkg, adults = 2, children = 0, infants = 0) {
    const unit = pkg ? Number(pkg.priceINR) : 0;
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

  // Preview reservation requests (status is ALWAYS 'pending_backend_confirmation')
  savePreviewRequest(requestRecord) {
    const existing = window.BVStorage.get(window.BV_CONFIG.storageKeys.previewRequests, []);
    // Strip any sensitive personal contact fields from localStorage — keep only reference summary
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
      status: 'cancellation_requested', // Never unilaterally mark as cancelled!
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
