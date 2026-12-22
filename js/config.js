/**
 * BharatVoyage Central Configuration
 * Keep all API endpoints, environment flags, language metadata, and Indian constants here.
 * NEVER store API secrets, payment keys, or private credentials in frontend files.
 */
window.BV_CONFIG = {
  brandName: 'BharatVoyage',
  // Set mode to 'api' when connecting to a live backend server.
  // 'mock' clearly displays preview notices and never claims live inventory or confirmed bookings.
  apiMode: 'mock',
  apiBaseUrl: '/api',
  endpoints: {
    destinations: '/destinations',
    packages: '/packages',
    packageDetail: (id) => `/packages/${encodeURIComponent(id)}`,
    departures: '/departures',
    bookings: '/bookings',
    bookingDetail: (id) => `/bookings/${encodeURIComponent(id)}`,
    cancellations: '/cancellations',
    vouchers: (id) => `/vouchers/${encodeURIComponent(id)}`,
    authLogin: '/auth/login',
    authRegister: '/auth/register',
    newsletter: '/newsletter'
  },
  currency: {
    code: 'INR',
    symbol: '₹',
    locale: 'en-IN'
  },
  storageKeys: {
    language: 'bv_lang_pref',
    savedIds: 'bv_saved_trip_ids',
    searchPrefs: 'bv_last_search',
    previewRequests: 'bv_preview_requests',
    previewCancellations: 'bv_preview_cancellations',
    previewUser: 'bv_preview_session'
  },
  // All 22 Scheduled Indian Languages + English
  languages: [
    { code: 'en', name: 'English', native: 'English', dir: 'ltr', script: 'Latin' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी', dir: 'ltr', script: 'Devanagari' },
    { code: 'ta', name: 'Tamil', native: 'தமிழ்', dir: 'ltr', script: 'Tamil' },
    { code: 'te', name: 'Telugu', native: 'తెలుగు', dir: 'ltr', script: 'Telugu' },
    { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', dir: 'ltr', script: 'Kannada' },
    { code: 'ml', name: 'Malayalam', native: 'മലയാളം', dir: 'ltr', script: 'Malayalam' },
    { code: 'bn', name: 'Bengali', native: 'বাংলা', dir: 'ltr', script: 'Bengali' },
    { code: 'mr', name: 'Marathi', native: 'मराठी', dir: 'ltr', script: 'Devanagari' },
    { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', dir: 'ltr', script: 'Gujarati' },
    { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', dir: 'ltr', script: 'Gurmukhi' },
    { code: 'or', name: 'Odia', native: 'ଓଡ଼ିଆ', dir: 'ltr', script: 'Odia' },
    { code: 'as', name: 'Assamese', native: 'অসমীয়া', dir: 'ltr', script: 'Bengali-Assamese' },
    { code: 'ur', name: 'Urdu', native: 'اردو', dir: 'rtl', script: 'Perso-Arabic (RTL)' },
    { code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्', dir: 'ltr', script: 'Devanagari' },
    { code: 'ks', name: 'Kashmiri', native: 'کٲشُر', dir: 'rtl', script: 'Perso-Arabic (RTL)' },
    { code: 'kok', name: 'Konkani', native: 'कोंकणी', dir: 'ltr', script: 'Devanagari' },
    { code: 'mni', name: 'Manipuri', native: 'মৈতৈলোন্', dir: 'ltr', script: 'Bengali/Meitei' },
    { code: 'ne', name: 'Nepali', native: 'नेपाली', dir: 'ltr', script: 'Devanagari' },
    { code: 'brx', name: 'Bodo', native: 'बड़ो', dir: 'ltr', script: 'Devanagari' },
    { code: 'doi', name: 'Dogri', native: 'डोगरी', dir: 'ltr', script: 'Devanagari' },
    { code: 'mai', name: 'Maithili', native: 'मैथिली', dir: 'ltr', script: 'Devanagari' },
    { code: 'sat', name: 'Santali', native: 'ᱥᱟᱱᱛᱟᱲᱤ', dir: 'ltr', script: 'Ol Chiki' }
  ],
  regions: [
    { id: 'north', labelKey: 'regions.north', icon: 'mountain' },
    { id: 'south', labelKey: 'regions.south', icon: 'palm' },
    { id: 'east', labelKey: 'regions.east', icon: 'sunrise' },
    { id: 'west', labelKey: 'regions.west', icon: 'compass' },
    { id: 'central', labelKey: 'regions.central', icon: 'castle' },
    { id: 'northeast', labelKey: 'regions.northeast', icon: 'leaf' },
    { id: 'ut', labelKey: 'regions.ut', icon: 'island' }
  ],
  categories: [
    'heritage',
    'hill-station',
    'beach',
    'honeymoon',
    'family',
    'adventure',
    'spiritual',
    'wildlife',
    'luxury',
    'budget',
    'weekend',
    'solo',
    'group'
  ],
  countryCodes: [
    { code: '+91', label: 'IN +91' },
    { code: '+1', label: 'US +1' },
    { code: '+44', label: 'UK +44' },
    { code: '+971', label: 'UAE +971' },
    { code: '+65', label: 'SG +65' },
    { code: '+61', label: 'AU +61' }
  ],
  budgetRanges: [
    { id: 'under-2000', min: 0, max: 1999, labelKey: 'catalog.budgetUnder2k' },
    { id: '2000-5000', min: 2000, max: 5000, labelKey: 'catalog.budget2k5k' },
    { id: '5000-10000', min: 5000, max: 10000, labelKey: 'catalog.budget5k10k' },
    { id: '10000-25000', min: 10000, max: 25000, labelKey: 'catalog.budget10k25k' },
    { id: '25000-50000', min: 25000, max: 50000, labelKey: 'catalog.budget25k50k' },
    { id: 'above-50000', min: 50001, max: Infinity, labelKey: 'catalog.budgetAbove50k' }
  ],
  durationRanges: [
    { id: '1-3', min: 1, max: 3, labelKey: 'catalog.durWeekend' },
    { id: '4-5', min: 4, max: 5, labelKey: 'catalog.durShort' },
    { id: '6-7', min: 6, max: 7, labelKey: 'catalog.durWeek' },
    { id: '8+', min: 8, max: Infinity, labelKey: 'catalog.durExtended' }
  ]
};
