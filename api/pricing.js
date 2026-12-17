/**
 * Star Plus Travel & Tourism LLC - Pricing Serverless Endpoint
 * Handles GET (fetch current rates) and POST (update rates with admin passcode authentication).
 */

import { verifyOpsSessionToken } from './admin-login.js';

// In-memory runtime cache for serverless environment
let inMemoryPricing = null;

const DEFAULT_RATES = {
  lastUpdated: new Date().toISOString(),
  updatedBy: 'system',
  visas: {
    uae30Day: {
      id: 'uae-30-day',
      name: '30-Day Single Entry Tourist Visa',
      priceAED: 380,
      priceUSD: 105,
      available: true,
      processingTime: '24–48 Hours',
      notes: 'Includes mandatory medical insurance'
    },
    uae60Day: {
      id: 'uae-60-day',
      name: '60-Day Single Entry Tourist Visa',
      priceAED: 590,
      priceUSD: 165,
      available: true,
      processingTime: '24–48 Hours',
      notes: 'Includes mandatory medical insurance'
    },
    expressFee: {
      id: 'express-fee',
      name: 'VIP Express Same-Day Processing Surcharge',
      priceAED: 150,
      priceUSD: 42,
      available: true,
      processingTime: '6–12 Hours',
      notes: 'Priority immigration clearance queue'
    },
    omanBusChange: {
      id: 'oman-bus-change',
      name: 'Oman Visa Change by Luxury Coach',
      priceAED: 650,
      priceUSD: 180,
      available: true,
      processingTime: 'Same Day',
      notes: 'Roundtrip coach + hotel room stay included'
    },
    schengenConcierge: {
      id: 'schengen-concierge',
      name: 'Schengen Concierge & File Prep',
      priceAED: 450,
      priceUSD: 125,
      available: true,
      processingTime: 'Express',
      notes: 'VFS/TLS file prep, dummy tickets, travel insurance'
    },
    sriLankaEta: {
      id: 'sri-lanka-eta',
      name: 'Sri Lanka Electronic ETA',
      priceAED: 220,
      priceUSD: 60,
      available: true,
      processingTime: '24 Hours',
      notes: 'Double entry 30-day tourist approval'
    }
  },
  packages: {
    dubaiLuxury: {
      id: 'dubai-luxury',
      title: 'Ultimate Dubai & Desert Safari Extravaganza',
      destination: 'Dubai & Abu Dhabi, UAE',
      duration: '5 Days / 4 Nights',
      priceAED: 2450,
      priceUSD: 675,
      badge: 'Bestseller',
      available: true
    },
    sriLankaScenic: {
      id: 'sri-lanka-scenic',
      title: 'Scenic Sri Lanka: Tea Hills, Wildlife & Beaches',
      destination: 'Colombo, Kandy, Ella & Yala',
      duration: '6 Days / 5 Nights',
      priceAED: 1890,
      priceUSD: 515,
      badge: 'Trending',
      available: true
    },
    bakuAzerbaijan: {
      id: 'baku-azerbaijan',
      title: 'Baku & Caucasus Wonders of Azerbaijan',
      destination: 'Baku & Gabala, Azerbaijan',
      duration: '5 Days / 4 Nights',
      priceAED: 2150,
      priceUSD: 595,
      badge: 'Popular',
      available: true
    },
    maldivesParadise: {
      id: 'maldives-paradise',
      title: 'Maldives Overwater Villa Paradise Escape',
      destination: 'North Malé Atoll, Maldives',
      duration: '4 Days / 3 Nights',
      priceAED: 4650,
      priceUSD: 1265,
      badge: 'Luxury Romance',
      available: true
    },
    baliGetaway: {
      id: 'bali-getaway',
      title: 'Bali Heavenly Getaway: Ubud & Seminyak',
      destination: 'Bali, Indonesia',
      duration: '7 Days / 6 Nights',
      priceAED: 2850,
      priceUSD: 775,
      badge: 'Bestseller',
      available: true
    },
    turkeyBalloons: {
      id: 'turkey-balloons',
      title: 'Classic Turkey: Istanbul & Cappadocia Balloons',
      destination: 'Istanbul & Cappadocia, Turkey',
      duration: '6 Days / 5 Nights',
      priceAED: 3350,
      priceUSD: 915,
      badge: 'Bucket List',
      available: true
    },
    umrahPremium: {
      id: 'umrah-premium',
      title: 'Premium Umrah Spiritual Journey',
      destination: 'Makkah & Madinah, KSA',
      duration: '7 Days / 6 Nights',
      priceAED: 2990,
      priceUSD: 815,
      badge: 'Spiritual Peace',
      available: true
    },
    dubaiMice: {
      id: 'dubai-mice',
      title: 'Executive Dubai MICE, Gala & Corporate Summit',
      destination: 'Dubai & Abu Dhabi, UAE',
      duration: '4 Days / 3 Nights',
      priceAED: 3450,
      priceUSD: 940,
      badge: 'Corporate VIP',
      available: true
    },
    caucasusRetreat: {
      id: 'caucasus-retreat',
      title: 'Caucasus Executive Leadership & Team Incentive Retreat',
      destination: 'Baku & Shahdag, Azerbaijan',
      duration: '5 Days / 4 Nights',
      priceAED: 2650,
      priceUSD: 725,
      badge: 'Executive Retreat',
      available: true
    },
    uaeGoldenVisa: {
      id: 'uae-golden-visa',
      title: 'UAE 10-Year Golden Visa & Concierge Relocation Bundle',
      destination: 'Dubai, United Arab Emirates',
      duration: 'Express 5-7 Days',
      priceAED: 4950,
      priceUSD: 1350,
      badge: '10-Year Residency',
      available: true
    },
    georgiaKazbegi: {
      id: 'georgia-kazbegi',
      title: 'Magical Georgia: Tbilisi, Kazbegi & Gudauri',
      destination: 'Tbilisi & Caucasus, Georgia',
      duration: '6 Days / 5 Nights',
      priceAED: 2250,
      priceUSD: 620,
      badge: 'Winter Special',
      available: true
    }
  },
  services: {
    ticketingMarkup: {
      id: 'ticketing-markup',
      name: 'Airline Ticket Issuance Service Fee',
      priceAED: 50,
      priceUSD: 14,
      description: 'Standard per-ticket issuance and route change management fee',
      available: true
    },
    flightConsultation: {
      id: 'flight-consultation',
      name: 'VIP Flight Route & Complex Itinerary Consultation',
      priceAED: 100,
      priceUSD: 28,
      description: 'Multi-city route planning and group fare negotiation',
      available: true
    },
    chauffeurHourly: {
      id: 'chauffeur-hourly',
      name: 'Private Luxury Chauffeur Base Daily Rate',
      priceAED: 450,
      priceUSD: 125,
      description: 'Executive sedan with fuel, toll fees, and bilingual chauffeur',
      available: true
    },
    hotelBookingFee: {
      id: 'hotel-booking-fee',
      name: 'Direct Hotel & Resort Concierge Booking Service',
      priceAED: 75,
      priceUSD: 21,
      description: 'Exclusive corporate rate matching and room upgrades',
      available: true
    }
  }
};

// Remote Cloud Data Store Connector (Supabase / Cloud KV)
// If SUPABASE_URL & SUPABASE_KEY (or SUPABASE_SERVICE_ROLE_KEY / SUPABASE_ANON_KEY) are configured,
// pricing is persisted across serverless cold starts in the 'site_pricing' table.
// Otherwise, it uses the resilient in-memory & fallback architecture.

async function fetchFromRemoteStore() {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseKey) {
    try {
      const res = await fetch(`${supabaseUrl.replace(/\/+$/, '')}/rest/v1/site_pricing?id=eq.global&select=pricing,updated_at`, {
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Accept': 'application/json'
        }
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length > 0 && rows[0].pricing) {
          return rows[0].pricing;
        }
      }
    } catch (err) {
      console.warn('[api/pricing] Remote store read failed:', err.message);
    }
  }

  // Also support custom KV / JSON store endpoint if configured
  const remoteEndpoint = process.env.SITE_PRICING_REMOTE_ENDPOINT;
  if (remoteEndpoint) {
    try {
      const res = await fetch(remoteEndpoint, {
        headers: {
          'Accept': 'application/json',
          ...(process.env.SITE_PRICING_REMOTE_SECRET ? { 'Authorization': `Bearer ${process.env.SITE_PRICING_REMOTE_SECRET}` } : {})
        }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && (data.pricing || data.visas)) {
          return data.pricing || data;
        }
      }
    } catch (err) {
      console.warn('[api/pricing] Custom remote endpoint read failed:', err.message);
    }
  }

  return null;
}

async function saveToRemoteStore(pricingData) {
  const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY;

  if (supabaseUrl && supabaseKey) {
    try {
      const endpoint = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/site_pricing`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'apikey': supabaseKey,
          'Authorization': `Bearer ${supabaseKey}`,
          'Content-Type': 'application/json',
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          id: 'global',
          pricing: pricingData,
          updated_at: new Date().toISOString()
        })
      });
      if (res.ok) {
        return true;
      }
    } catch (err) {
      console.warn('[api/pricing] Remote store save failed:', err.message);
    }
  }

  const remoteEndpoint = process.env.SITE_PRICING_REMOTE_ENDPOINT;
  if (remoteEndpoint) {
    try {
      const res = await fetch(remoteEndpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.SITE_PRICING_REMOTE_SECRET ? { 'Authorization': `Bearer ${process.env.SITE_PRICING_REMOTE_SECRET}` } : {})
        },
        body: JSON.stringify({ pricing: pricingData })
      });
      if (res.ok) {
        return true;
      }
    } catch (err) {
      console.warn('[api/pricing] Custom remote endpoint save failed:', err.message);
    }
  }

  return false;
}

export default async function handler(req, res) {
  // CORS & Security Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  // GET: Retrieve active rates (checks in-memory first, then remote cloud store, falls back to defaults)
  if (req.method === 'GET') {
    if (!inMemoryPricing) {
      const remoteData = await fetchFromRemoteStore();
      if (remoteData) {
        inMemoryPricing = {
          ...DEFAULT_RATES,
          ...remoteData,
          visas: { ...DEFAULT_RATES.visas, ...(remoteData.visas || {}) },
          packages: { ...DEFAULT_RATES.packages, ...(remoteData.packages || {}) },
          services: { ...DEFAULT_RATES.services, ...(remoteData.services || {}) }
        };
      }
    }
    const currentData = inMemoryPricing || DEFAULT_RATES;
    return res.status(200).json({
      success: true,
      pricing: currentData
    });
  }

  // POST: Update rates (Admin passcode protected)
  if (req.method === 'POST') {
    try {
      const authHeader = req.headers['authorization'] || '';
      const providedToken = authHeader.replace(/^Bearer\s+/i, '').trim();

      // Default staff passcode or env variable + cryptographic signed spadm1 session token check
      const validPasscode = process.env.STARPLUS_ADMIN_PASSCODE || 'starplus2026';
      const verifiedOps = verifyOpsSessionToken(providedToken);

      // Require non-empty valid token
      if (!providedToken || (!verifiedOps.valid && providedToken !== validPasscode)) {
        return res.status(401).json({
          success: false,
          message: 'Unauthorized: Valid staff authentication session required'
        });
      }

      let payload = req.body;
      if (typeof payload === 'string') {
        try { payload = JSON.parse(payload); } catch (e) {}
      }

      if (!payload || typeof payload !== 'object') {
        return res.status(400).json({
          success: false,
          message: 'Invalid payload: JSON object expected'
        });
      }

      inMemoryPricing = {
        ...DEFAULT_RATES,
        ...payload,
        lastUpdated: new Date().toISOString(),
        updatedBy: payload.updatedBy || 'Staff Admin'
      };

      // Asynchronously/await push to remote cloud store if configured
      await saveToRemoteStore(inMemoryPricing);

      return res.status(200).json({
        success: true,
        message: 'Live rates published to global network',
        pricing: inMemoryPricing
      });
    } catch (err) {
      console.error('API /api/pricing error:', err);
      return res.status(500).json({
        success: false,
        message: 'Internal server error updating pricing',
        error: err.message
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: 'Method Not Allowed'
  });
}
