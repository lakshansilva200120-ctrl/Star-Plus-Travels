/**
 * Star Plus Travels - Dinu ("Ask Dinu") Full-Website Knowledge Indexer & Conversational Engine
 * 100% Client-Side, Zero Paid APIs.
 * Automatically crawls & indexes internal website pages (cached in sessionStorage),
 * merges live Operations Hub pricing & currency rates, understands natural greetings,
 * typos, plurals, synonyms, and multi-turn context, and builds tailored answers.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ConciergeKnowledge = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const SESSION_INDEX_KEY = 'starplus_dinu_site_index_v3';

  const INTERNAL_PAGES = [
    { url: '/index.html', label: 'Home', defaultAction: 'Explore Homepage' },
    { url: '/packages.html', label: 'Holiday Packages', defaultAction: 'View Holiday Packages' },
    { url: '/destinations.html', label: 'Destinations', defaultAction: 'Explore Destinations' },
    { url: '/visa-services.html', label: 'Visa Services', defaultAction: 'Check Visa Rates' },
    { url: '/why-us.html', label: 'About Star Plus', defaultAction: 'Why Travel With Us' },
    { url: '/faq.html', label: 'FAQs', defaultAction: 'Read Full FAQs' },
    { url: '/contact.html', label: 'Contact & Offices', defaultAction: 'View Office Locations' },
    { url: '/careers.html', label: 'Careers', defaultAction: 'View Open Roles' },
    { url: '/partners.html', label: 'B2B Partners', defaultAction: 'Explore B2B Portal' },
    { url: '/terms.html', label: 'Terms & Policies', defaultAction: 'Read Booking Terms' }
  ];

  const KNOWLEDGE_BASE = {
    brand: {
      name: 'Star Plus Travel & Tourism LLC',
      tagline: 'DTCM Licensed & IATA Accredited Travel Concierge • Dubai & Sri Lanka',
      headquarters: 'Twin Towers / Al Maktoum Road, Deira, Dubai, United Arab Emirates',
      branchColombo: 'Colombo, Western Province, Sri Lanka'
    },
    contacts: {
      whatsapp: '+971 52 758 2293',
      whatsappRaw: '971527582293',
      landline: '+971 4 227 0005',
      dubaiOfficeDirect: '+971 4 575 1321',
      sriLankaLine1: '+94 76 696 9799',
      sriLankaLine2: '+94 76 611 9799',
      email: 'info@starplustraveluae.com',
      website: 'https://starplustraveluae.com',
      workingHours: 'Daily, 9:00 AM – 10:00 PM GST (7 days a week)'
    }
  };

  // Stop words stripped during query tokenization
  const STOP_WORDS = new Set([
    'a', 'an', 'the', 'and', 'or', 'but', 'if', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from',
    'is', 'are', 'was', 'were', 'be', 'been', 'being', 'am', 'do', 'does', 'did', 'have', 'has', 'had',
    'can', 'could', 'would', 'should', 'will', 'shall', 'may', 'might', 'must',
    'i', 'me', 'my', 'mine', 'we', 'us', 'our', 'ours', 'you', 'your', 'yours', 'it', 'its', 'they', 'them',
    'what', 'which', 'who', 'whom', 'this', 'that', 'these', 'those', 'there', 'here',
    'tell', 'show', 'give', 'please', 'pls', 'plz', 'want', 'need', 'looking', 'look', 'know', 'about',
    'like', 'some', 'any', 'more', 'info', 'information', 'details', 'detail', 'help', 'dinu', 'star', 'plus',
    'travel', 'travels', 'tourism', 'llc', 'today', 'now', 'get', 'got', 'going', 'go', 'plan', 'planning'
  ]);

  // Domain vocabulary for fuzzy typo correction
  const DOMAIN_VOCAB = [
    'visa', 'tourist', 'extension', 'renewal', 'oman', 'schengen', 'golden', 'express', 'passport',
    'srilanka', 'colombo', 'kandy', 'sigiriya', 'ella', 'nuwara', 'eliya', 'yala', 'bentota', 'mirissa', 'galle', 'dambulla',
    'dubai', 'abudhabi', 'safari', 'desert', 'khalifa', 'marina', 'yacht', 'dhow',
    'azerbaijan', 'baku', 'gabala', 'shahdag', 'gobustan', 'sheki', 'caucasus',
    'georgia', 'tbilisi', 'kazbegi', 'gudauri', 'gergeti', 'kakheti',
    'maldives', 'overwater', 'villa', 'lagoon', 'honeymoon', 'seaplane',
    'turkey', 'istanbul', 'cappadocia', 'balloon',
    'bali', 'indonesia', 'ubud', 'seminyak',
    'umrah', 'makkah', 'madinah', 'saudi',
    'tabby', 'installment', 'payment', 'currency',
    'transfer', 'airport', 'chauffeur', 'flight', 'ticket', 'hotel',
    'office', 'location', 'address', 'deira', 'contact', 'phone', 'whatsapp', 'email',
    'career', 'job', 'hiring', 'partner', 'corporate', 'mice', 'refund', 'cancel'
  ];

  // Synonym expansion map
  const SYNONYM_GROUPS = [
    ['visa', 'visas', 'evisa', 'e-visa', 'eta', 'permit', 'entry'],
    ['extension', 'extend', 'renewal', 'renew', 'change', 'status change', 'a2a', 'oman bus', 'inside country'],
    ['30', '30-day', '30days', 'month', 'monthly'],
    ['60', '60-day', '60days', 'two months'],
    ['sri lanka', 'srilanka', 'ceylon', 'lanka', 'sigiriya', 'kandy', 'ella', 'nuwara eliya', 'yala', 'bentota', 'galle', 'mirissa'],
    ['azerbaijan', 'baku', 'gabala', 'shahdag', 'gobustan', 'sheki'],
    ['georgia', 'tbilisi', 'kazbegi', 'gudauri', 'gergeti', 'kakheti'],
    ['dubai', 'abudhabi', 'abu dhabi', 'desert safari', 'burj khalifa', 'marina yacht', 'dhow'],
    ['maldives', 'maldive', 'overwater', 'lagoon', 'male', 'seaplane'],
    ['turkey', 'turkiye', 'istanbul', 'cappadocia', 'balloon', 'balloons'],
    ['bali', 'indonesia', 'ubud', 'seminyak'],
    ['umrah', 'makkah', 'mecca', 'madinah', 'medina', 'pilgrimage'],
    ['honeymoon', 'romantic', 'couple', 'couples', 'anniversary', 'wedding'],
    ['family', 'kids', 'children', 'child', 'group'],
    ['tabby', 'installment', 'installments', 'instalment', 'split', 'bnpl', 'pay later', 'financing', 'monthly payment'],
    ['transfer', 'transfers', 'airport', 'pickup', 'drop', 'chauffeur', 'driver', 'sedan', 'van', 'suv', 'transport'],
    ['flight', 'flights', 'ticket', 'tickets', 'ticketing', 'airline', 'airfare', 'emirates', 'flydubai', 'srilankan'],
    ['office', 'location', 'address', 'where', 'branch', 'deira', 'twin towers', 'al maktoum', 'directions', 'map'],
    ['contact', 'phone', 'call', 'number', 'landline', 'whatsapp', 'email', 'reach', 'hours', 'open', 'timing'],
    ['price', 'prices', 'pricing', 'cost', 'costs', 'rate', 'rates', 'fee', 'fees', 'charge', 'budget', 'quote', 'much', 'cheap', 'cheapest', 'affordable'],
    ['corporate', 'mice', 'business', 'summit', 'delegation', 'incentive', 'retreat'],
    ['career', 'careers', 'job', 'jobs', 'vacancy', 'hiring', 'work', 'apply', 'cv', 'resume'],
    ['partner', 'partners', 'b2b', 'agency', 'sub-agent', 'commission', 'wholesale'],
    ['cancel', 'cancellation', 'refund', 'policy', 'terms', 'reschedule']
  ];

  // Format AED price dynamically alongside visitor's active currency if switched
  function formatLivePrice(aedAmount) {
    if (!aedAmount || isNaN(aedAmount)) return null;
    const num = Number(aedAmount);
    const aedText = `AED ${num.toLocaleString()}`;
    try {
      if (typeof window !== 'undefined' && typeof window.formatPrice === 'function') {
        const activeCurr = (window.currentCurrency || localStorage.getItem('starplus_currency') || 'AED').toUpperCase();
        if (activeCurr !== 'AED') {
          const converted = window.formatPrice(num);
          if (converted && !converted.includes('AED')) {
            return `${converted} (${aedText})`;
          }
        }
      }
    } catch (_) {}
    return aedText;
  }

  // Pull latest live pricing snapshot from Operations Hub / StarplusPricing
  function getLivePricingSnapshot() {
    try {
      if (typeof window !== 'undefined' && window.StarplusPricing && typeof window.StarplusPricing.getPricing === 'function') {
        return window.StarplusPricing.getPricing();
      }
      const raw = typeof localStorage !== 'undefined' ? localStorage.getItem('starplus_live_pricing_v1') : null;
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return null;
  }

  // Simple stemmer & normalizer
  function stemWord(w) {
    if (!w || w.length <= 3) return w;
    if (w.endsWith('ies') && w.length > 4) return w.slice(0, -3) + 'y';
    if (w.endsWith('es') && (w.endsWith('ses') || w.endsWith('ches') || w.endsWith('shes') || w.endsWith('xes'))) return w.slice(0, -2);
    if (w.endsWith('s') && !w.endsWith('ss') && !w.endsWith('us') && !w.endsWith('is') && w !== 'maldives') return w.slice(0, -1);
    return w;
  }

  // Bounded Levenshtein distance for typo tolerance
  function editDistance(a, b) {
    if (a === b) return 0;
    if (Math.abs(a.length - b.length) > 2) return 3;
    const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
    for (let j = 1; j <= b.length; j++) {
      let prev = dp[0];
      dp[0] = j;
      for (let i = 1; i <= a.length; i++) {
        const temp = dp[i];
        dp[i] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
        prev = temp;
      }
    }
    return dp[a.length];
  }

  function correctTypo(token) {
    if (token.length < 5 || DOMAIN_VOCAB.includes(token)) return token;
    const maxDist = token.length >= 8 ? 2 : 1;
    let best = token;
    let bestDist = maxDist + 1;
    for (const vocab of DOMAIN_VOCAB) {
      const d = editDistance(token, vocab);
      if (d < bestDist) {
        bestDist = d;
        best = vocab;
        if (d === 1) break;
      }
    }
    return best;
  }

  function extractQuerySignals(rawQuery) {
    const clean = rawQuery
      .toLowerCase()
      .replace(/sri\s+lanka/g, 'srilanka')
      .replace(/abu\s+dhabi/g, 'abudhabi')
      .replace(/nuwara\s+eliya/g, 'nuwara eliya')
      .replace(/burj\s+khalifa/g, 'burj khalifa')
      .replace(/golden\s+visa/g, 'golden visa')
      .replace(/[^\w\s\u0D80-\u0DFF%-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const rawTokens = clean.split(' ').filter(Boolean);
    const baseTokens = [];
    rawTokens.forEach(tok => {
      if (STOP_WORDS.has(tok)) return;
      const corrected = correctTypo(tok);
      const stemmed = stemWord(corrected);
      baseTokens.push(corrected);
      if (stemmed !== corrected) baseTokens.push(stemmed);
    });

    // Expand synonyms
    const expanded = new Set(baseTokens);
    const fullPhrase = ' ' + clean + ' ';
    SYNONYM_GROUPS.forEach(group => {
      const matched = group.some(term => {
        if (term.includes(' ')) return fullPhrase.includes(' ' + term + ' ');
        return expanded.has(term) || expanded.has(stemWord(term));
      });
      if (matched) {
        group.forEach(term => {
          expanded.add(term);
          term.split(' ').forEach(part => {
            if (part.length > 2) expanded.add(part);
          });
        });
      }
    });

    return {
      clean,
      baseTokens: Array.from(new Set(baseTokens)),
      expandedTokens: Array.from(expanded),
      asksPrice: /\b(price|pricing|cost|rate|rates|fee|fees|how much|budget|cheap|cheapest|quote|aed|usd|lkr)\b/i.test(rawQuery) || /මිල|ගාස්තු|කොපමණ/.test(rawQuery),
      asksDuration: /\b(how long|days|nights|duration|processing time|turnaround|how fast|urgent|express|same day)\b/i.test(rawQuery),
      asksDocs: /\b(document|documents|requirement|requirements|need|needed|paperwork|apply|passport|photo)\b/i.test(rawQuery),
      asksCustomize: /\b(custom|customize|customise|tailor|bespoke|change|modify|private)\b/i.test(rawQuery)
    };
  }

  /**
   * Build baseline structured knowledge chunks from live in-memory services & official data
   */
  function buildCoreKnowledgeChunks() {
    const live = getLivePricingSnapshot();
    const v = (live && live.visas) || {};
    const p = (live && live.packages) || {};
    const s = (live && live.services) || {};

    const v30 = (v.uae30Day && v.uae30Day.priceAED) || 380;
    const v60 = (v.uae60Day && v.uae60Day.priceAED) || 590;
    const vExpress = (v.expressFee && v.expressFee.priceAED) || 150;
    const vOman = (v.omanBusChange && v.omanBusChange.priceAED) || 650;
    const vSchengen = (v.schengenConcierge && v.schengenConcierge.priceAED) || 450;
    const vSlEta = (v.sriLankaEta && v.sriLankaEta.priceAED) || 220;
    const vGolden = (p.uaeGoldenVisa && p.uaeGoldenVisa.priceAED) || 4950;

    const chunks = [
      // VISAS
      {
        id: 'visa-uae-tourist',
        category: 'visa',
        heading: 'UAE 30-Day & 60-Day Tourist Visas',
        priceAED: v30,
        secondaryPriceNote: `30-Day from ${formatLivePrice(v30)} • 60-Day from ${formatLivePrice(v60)} (Express 6–12hr +${formatLivePrice(vExpress)})`,
        duration: '24–48 Hours Standard (6–12 Hours VIP Express available)',
        summary: `Official UAE Single & Multiple Entry Tourist Visas with mandatory medical insurance included and 99.2% approval rate.`,
        bullets: [
          `30-Day UAE Tourist Visa: from ${formatLivePrice(v30)}`,
          `60-Day UAE Tourist Visa: from ${formatLivePrice(v60)}`,
          `Documents needed: Clear passport scan (6+ months validity) & white-background photo`,
          `0% Tabby 4-month installments supported`
        ],
        url: '/visa-services.html',
        actionLabel: 'Check UAE Visa Rates →',
        tags: ['visa', 'uae', 'dubai', 'tourist visa', 'visit visa', '30-day', '60-day', '30', '60', 'multiple entry', 'single entry', 'express', 'වීසා']
      },
      {
        id: 'visa-extension-oman-a2a',
        category: 'visa',
        heading: 'UAE Visa Extension, Renewal & Oman / A2A Change',
        priceAED: vOman,
        secondaryPriceNote: `Oman Luxury Coach Visa Change from ${formatLivePrice(vOman)} • Inside-Country & Airport-to-Airport (A2A) options`,
        duration: 'Same-Day Processing',
        summary: `Seamless UAE visa extensions without exiting, Airport-to-Airport (A2A) flydubai/Air Arabia status changes, and Oman luxury coach visa renewal runs.`,
        bullets: [
          `Oman Visa Change by Luxury Coach: from ${formatLivePrice(vOman)} (includes roundtrip coach & hotel stay)`,
          `Airport-to-Airport (A2A) Express Change: same-day DXB/SHJ turnaround`,
          `Inside-UAE Tourist Visa Extension: 30-day or 60-day renewal without exit`
        ],
        url: '/visa-services.html',
        actionLabel: 'View Visa Change Options →',
        tags: ['extension', 'extend', 'renewal', 'renew', 'oman', 'oman bus', 'a2a', 'airport to airport', 'visa change', 'status change', 'overstay']
      },
      {
        id: 'visa-golden-uae',
        category: 'visa',
        heading: 'UAE 10-Year Golden Visa & Residency Concierge',
        priceAED: vGolden,
        duration: 'Express 5–7 Working Days',
        summary: `End-to-end 10-Year UAE Golden Visa nomination, document attestation, medical VIP fast-track, and Emirates ID typing for investors, property owners, and skilled professionals.`,
        bullets: [
          `Complete Golden Visa Concierge Bundle: from ${formatLivePrice(vGolden)}`,
          `Includes VIP medical fitness, Emirates ID biometrics & family sponsorship guidance`
        ],
        url: '/visa-services.html',
        actionLabel: 'Explore Golden Visa →',
        tags: ['golden visa', 'golden', '10-year', '10 year', 'residency', 'investor visa', 'emirates id']
      },
      {
        id: 'visa-schengen-international',
        category: 'visa',
        heading: 'Schengen, Sri Lanka ETA, Azerbaijan & Saudi Umrah Visas',
        priceAED: vSchengen,
        secondaryPriceNote: `Schengen File Prep ${formatLivePrice(vSchengen)} • Sri Lanka ETA ${formatLivePrice(vSlEta)}`,
        duration: '24 Hours (e-Visas) / Priority VFS Appointments (Schengen)',
        summary: `Global visa assistance from Dubai including Schengen Europe VFS/TLS file preparation, Sri Lanka Electronic ETA, Azerbaijan ASAN e-Visa, and Saudi Tourist/Umrah e-Visas.`,
        bullets: [
          `Schengen Concierge & File Prep: ${formatLivePrice(vSchengen)} (appointment booking, flight/hotel itinerary, travel insurance)`,
          `Sri Lanka 30-Day Electronic ETA: ${formatLivePrice(vSlEta)} (24hr approval)`,
          `Azerbaijan ASAN e-Visa & Saudi 1-Year Multiple Entry e-Visa for GCC residents`
        ],
        url: '/visa-services.html',
        actionLabel: 'View Global Visa Services →',
        tags: ['schengen', 'europe visa', 'vfs', 'sri lanka eta', 'azerbaijan visa', 'asan', 'saudi visa', 'umrah visa', 'uk visa', 'usa visa']
      },

      // SRI LANKA PACKAGES
      {
        id: 'pkg-sri-lanka-scenic',
        category: 'package',
        heading: 'Sri Lanka Private Luxury Tours (Kandy, Sigiriya, Ella, Yala & Bentota)',
        priceAED: (p.sriLankaScenic && p.sriLankaScenic.priceAED) || 1890,
        secondaryPriceNote: `6D/5N Scenic Sri Lanka from ${formatLivePrice((p.sriLankaScenic && p.sriLankaScenic.priceAED) || 1890)} • 7D/6N Wildlife & Heritage from ${formatLivePrice(2350)}`,
        duration: '5 to 7 Days (100% Customizable)',
        summary: `Private chauffeur-guided Sri Lanka circuits operated directly by our Dubai & Colombo desks featuring 4★/5★ boutique resorts, daily breakfast, and luxury AC transport.`,
        bullets: [
          `Scenic Sri Lanka (6D/5N): from ${formatLivePrice((p.sriLankaScenic && p.sriLankaScenic.priceAED) || 1890)}/person — Kandy Tooth Relic, Nuwara Eliya tea hills, Ella Nine Arch blue train & Bentota beach`,
          `Wildlife Safari & Heritage (7D/6N): from ${formatLivePrice(2350)}/person — UNESCO Sigiriya Lion Rock, Dambulla Caves & Yala 4x4 leopard safari`,
          `Includes private English/Sinhala chauffeur-guide, 4/5★ stays, breakfast & BIA airport transfers`
        ],
        url: '/packages.html',
        actionLabel: 'View Sri Lanka Packages →',
        tags: ['srilanka', 'sri lanka', 'ceylon', 'colombo', 'kandy', 'sigiriya', 'ella', 'nuwara', 'eliya', 'yala', 'bentota', 'mirissa', 'galle', 'dambulla', 'safari', 'tea', 'ශ්‍රී ලංකා']
      },

      // DUBAI PACKAGES
      {
        id: 'pkg-dubai-luxury',
        category: 'package',
        heading: 'Dubai & Abu Dhabi Luxury Holiday Packages',
        priceAED: (p.dubaiLuxury && p.dubaiLuxury.priceAED) || 2450,
        secondaryPriceNote: `4D/3N Family Experience from ${formatLivePrice(1850)} • 5D/4N Ultimate Luxury from ${formatLivePrice((p.dubaiLuxury && p.dubaiLuxury.priceAED) || 2450)}`,
        duration: '4 Days / 3 Nights or 5 Days / 4 Nights',
        summary: `Curated Dubai & Abu Dhabi city breaks featuring 4★/5★ hotels, Burj Khalifa At The Top, VIP red dune desert safari with BBQ dinner, and Dubai Marina luxury yacht/dhow cruise.`,
        bullets: [
          `Signature 4D/3N Dubai Experience: from ${formatLivePrice(1850)}/person`,
          `Ultimate 5D/4N Dubai & Desert Extravaganza: from ${formatLivePrice((p.dubaiLuxury && p.dubaiLuxury.priceAED) || 2450)}/person`,
          `Includes hotel + breakfast, Burj Khalifa 124th/125th floor, Desert Safari, Marina cruise & private DXB transfers`
        ],
        url: '/packages.html',
        actionLabel: 'View Dubai Packages →',
        tags: ['dubai package', 'dubai tour', 'dubai holiday', 'abudhabi', 'abu dhabi', 'desert safari', 'burj khalifa', 'marina yacht', 'dhow cruise', 'uae tour']
      },

      // AZERBAIJAN / BAKU
      {
        id: 'pkg-baku-azerbaijan',
        category: 'package',
        heading: 'Baku, Gabala & Shahdag (Azerbaijan Packages)',
        priceAED: (p.bakuAzerbaijan && p.bakuAzerbaijan.priceAED) || 2150,
        secondaryPriceNote: `5D/4N Baku & Shahdag from ${formatLivePrice(1950)} • Baku & Gabala w/ Flights from ${formatLivePrice((p.bakuAzerbaijan && p.bakuAzerbaijan.priceAED) || 2150)}`,
        duration: '5 Days / 4 Nights & 6 Days / 5 Nights',
        summary: `Explore Baku's UNESCO Old City (Icherisheher), Flame Towers, Gobustan mud volcanoes, Gabala alpine cable car, and Shahdag mountain resort.`,
        bullets: [
          `5D/4N Baku & Shahdag Escape: from ${formatLivePrice(1950)}/person`,
          `5D/4N Baku & Gabala Wonders (Return Flights Included): from ${formatLivePrice((p.bakuAzerbaijan && p.bakuAzerbaijan.priceAED) || 2150)}/person`,
          `6D/5N Silk Road & Sheki Tour: from ${formatLivePrice(2390)}/person`
        ],
        url: '/packages.html',
        actionLabel: 'Explore Azerbaijan Tours →',
        tags: ['azerbaijan', 'baku', 'gabala', 'shahdag', 'gobustan', 'sheki', 'flame towers', 'caucasus']
      },

      // GEORGIA
      {
        id: 'pkg-georgia-kazbegi',
        category: 'package',
        heading: 'Magical Georgia: Tbilisi, Kazbegi & Gudauri',
        priceAED: (p.georgiaKazbegi && p.georgiaKazbegi.priceAED) || 2250,
        secondaryPriceNote: `5D/4N Alpine Tour from ${formatLivePrice(1890)} • 6D/5N Tbilisi, Kazbegi & Gudauri from ${formatLivePrice((p.georgiaKazbegi && p.georgiaKazbegi.priceAED) || 2250)}`,
        duration: '5 Days / 4 Nights & 6 Days / 5 Nights',
        summary: `Discover Old Tbilisi's cobblestone alleys and sulfur baths, Ananuri Fortress, Gudauri ski slopes, Kakheti wine valley, and 4x4 excursion to Gergeti Trinity Church under Mount Kazbek.`,
        bullets: [
          `5D/4N Majestic Georgia & Kazbegi: from ${formatLivePrice(1890)}/person`,
          `6D/5N Magical Georgia (Tbilisi, Kazbegi & Gudauri): from ${formatLivePrice((p.georgiaKazbegi && p.georgiaKazbegi.priceAED) || 2250)}/person`,
          `Includes 4★ boutique stays, daily breakfast, private 4x4 mountain tour & airport transfers`
        ],
        url: '/packages.html',
        actionLabel: 'Explore Georgia Packages →',
        tags: ['georgia', 'tbilisi', 'kazbegi', 'gudauri', 'gergeti', 'kakheti', 'snow', 'ski', 'caucasus']
      },

      // MALDIVES / HONEYMOON
      {
        id: 'pkg-maldives',
        category: 'package',
        heading: 'Maldives Overwater Villa & Honeymoon Escapes',
        priceAED: 3850,
        secondaryPriceNote: `4D/3N Overwater Lagoon Retreat from ${formatLivePrice(3850)} (All-Inclusive Resort Paradise ${formatLivePrice((p.maldivesParadise && p.maldivesParadise.priceAED) || 4650)})`,
        duration: '4 Days / 3 Nights (Extendable)',
        summary: `Private overwater bungalows in North Malé Atoll with crystal-clear lagoon access, speedboat/seaplane transfers, all-inclusive gourmet dining, snorkeling, and sunset dolphin cruise.`,
        bullets: [
          `Overwater Villa Retreat (4D/3N): from ${formatLivePrice(3850)}/person`,
          `Includes speedboat/seaplane airport transfers, all-inclusive dine-around, snorkeling gear & sunset cruise`,
          `Ideal for honeymoons, anniversaries & luxury island escapes`
        ],
        url: '/packages.html',
        actionLabel: 'View Maldives Retreats →',
        tags: ['maldives', 'maldive', 'overwater', 'villa', 'lagoon', 'honeymoon', 'romantic', 'couple', 'anniversary', 'island', 'seaplane']
      },

      // TURKEY, BALI & UMRAH
      {
        id: 'pkg-turkey-bali-umrah',
        category: 'package',
        heading: 'Turkey (Cappadocia), Bali & Premium Umrah Packages',
        priceAED: (p.baliGetaway && p.baliGetaway.priceAED) || 2850,
        secondaryPriceNote: `Bali 7D/6N ${formatLivePrice((p.baliGetaway && p.baliGetaway.priceAED) || 2850)} • Umrah 7D/6N ${formatLivePrice((p.umrahPremium && p.umrahPremium.priceAED) || 2990)} • Turkey 6D/5N ${formatLivePrice((p.turkeyBalloons && p.turkeyBalloons.priceAED) || 3350)}`,
        duration: '6 to 7 Days',
        summary: `Additional international bestsellers curated from Dubai with flights, handpicked 4★/5★ hotels, guided tours, and VIP ground transfers.`,
        bullets: [
          `Bali Heavenly Getaway (Ubud & Seminyak, 7D/6N): from ${formatLivePrice((p.baliGetaway && p.baliGetaway.priceAED) || 2850)}/person`,
          `Classic Turkey: Istanbul & Cappadocia Balloons (6D/5N): from ${formatLivePrice((p.turkeyBalloons && p.turkeyBalloons.priceAED) || 3350)}/person`,
          `Premium Umrah Spiritual Journey (Makkah & Madinah, 7D/6N): from ${formatLivePrice((p.umrahPremium && p.umrahPremium.priceAED) || 2990)}/person`
        ],
        url: '/packages.html',
        actionLabel: 'Browse All Tour Packages →',
        tags: ['turkey', 'turkiye', 'istanbul', 'cappadocia', 'balloon', 'bali', 'indonesia', 'ubud', 'seminyak', 'umrah', 'makkah', 'mecca', 'madinah', 'medina']
      },

      // FLIGHTS & AIRPORT TRANSFERS
      {
        id: 'svc-flights-transfers',
        category: 'transfer',
        heading: 'Flights, Ticketing & VIP Airport Chauffeur Transfers',
        priceAED: (s.chauffeurHourly && s.chauffeurHourly.priceAED) || 450,
        secondaryPriceNote: `Private Chauffeur Daily Rate from ${formatLivePrice((s.chauffeurHourly && s.chauffeurHourly.priceAED) || 450)} • Airline Ticketing Fee ${formatLivePrice((s.ticketingMarkup && s.ticketingMarkup.priceAED) || 50)}`,
        duration: '24/7 Dispatch in Dubai (DXB/DWC) & Colombo (BIA)',
        summary: `Global airline ticketing (Emirates, SriLankan Airlines, flydubai, Etihad, Qatar Airways) with unpublished group/corporate fares, plus 24/7 VIP airport Meet & Greet and private chauffeur-driven sedans, SUVs, and Mercedes vans.`,
        bullets: [
          `Private Chauffeur Full-Day Service: from ${formatLivePrice((s.chauffeurHourly && s.chauffeurHourly.priceAED) || 450)} (includes fuel, Salik/tolls & bilingual driver)`,
          `Airline Ticket Issuance & Multi-City Route Desk: Emirates, flydubai, SriLankan & global IATA carriers`,
          `Direct Hotel & Resort Concierge Booking with room upgrade matching`
        ],
        url: '/contact.html',
        actionLabel: 'Request Flight / Transfer Quote →',
        tags: ['transfer', 'airport', 'pickup', 'chauffeur', 'driver', 'car', 'van', 'suv', 'sedan', 'flight', 'ticket', 'ticketing', 'airline', 'airfare', 'emirates', 'flydubai', 'hotel booking', 'ප්‍රවාහන', 'ගුවන්']
      },

      // TABBY & PAYMENTS
      {
        id: 'svc-tabby-payments',
        category: 'payment',
        heading: 'Tabby 0% Installments & Flexible Payment Options',
        priceAED: null,
        duration: 'Split into 4 Monthly Payments (0% Interest)',
        summary: `Book your holiday package, flight, or UAE visa today and split the total into 4 interest-free monthly installments with Tabby—zero interest and zero hidden fees.`,
        bullets: [
          `Tabby Split-in-4: Pay 25% upfront and the rest over 3 months at 0% interest`,
          `Accepted methods: Visa, MasterCard, American Express, Tabby, Bank Wire Transfer, or Cash at our Deira Dubai & Colombo offices`,
          `Multi-currency display supported across AED, USD, LKR, GBP, EUR & INR`
        ],
        url: '/faq.html',
        actionLabel: 'View Payment & Tabby FAQs →',
        tags: ['tabby', 'installment', 'instalment', 'split', 'pay later', 'bnpl', '0%', 'interest', 'payment', 'pay', 'card', 'credit card', 'bank transfer', 'currency', 'ගෙවීම්']
      },

      // OFFICES, LOCATION & CONTACTS
      {
        id: 'info-offices-contact',
        category: 'office',
        heading: 'Star Plus Travel Offices & Direct Contact Numbers (Dubai & Sri Lanka)',
        priceAED: null,
        duration: 'Open 7 Days a Week • 9:00 AM – 10:00 PM GST',
        summary: `Visit our DTCM-licensed headquarters in Deira, Dubai or our regional operations hub in Colombo, Sri Lanka—or reach our 5-minute rapid WhatsApp desk anytime.`,
        bullets: [
          `Dubai HQ: Twin Towers / Al Maktoum Road, Deira, Dubai, UAE`,
          `WhatsApp Concierge: +971 52 758 2293 | Dubai Landline: +971 4 227 0005 / +971 4 575 1321`,
          `Colombo Branch (Sri Lanka): +94 76 696 9799 | +94 76 611 9799`,
          `Email: info@starplustraveluae.com | Hours: 9:00 AM – 10:00 PM GST Daily`
        ],
        url: '/contact.html',
        actionLabel: 'View Office Map & Contacts →',
        tags: ['office', 'location', 'address', 'where', 'deira', 'twin towers', 'al maktoum', 'branch', 'contact', 'phone', 'call', 'number', 'landline', 'whatsapp', 'email', 'hours', 'open', 'timing', 'කාර්යාලය', 'දුරකථන']
      },

      // CORPORATE MICE, B2B PARTNERS & CAREERS
      {
        id: 'info-corporate-mice',
        category: 'package',
        heading: 'Corporate Travel, MICE Summits & B2B Agency Partnerships',
        priceAED: (p.dubaiMice && p.dubaiMice.priceAED) || 3450,
        duration: 'Dedicated 24/7 Account Liaison',
        summary: `Full-scale corporate delegations, executive incentive retreats in Dubai, Caucasus & Sri Lanka, group e-visa processing, and wholesale B2B sub-agent rates.`,
        bullets: [
          `Executive Dubai MICE & Summit Package: from ${formatLivePrice((p.dubaiMice && p.dubaiMice.priceAED) || 3450)}/delegate`,
          `Caucasus Leadership Retreat: from ${formatLivePrice((p.caucasusRetreat && p.caucasusRetreat.priceAED) || 2650)}/delegate`,
          `B2B Travel Agency & Corporate Partner portal available at /partners.html`
        ],
        url: '/partners.html',
        actionLabel: 'Explore Corporate & B2B →',
        tags: ['corporate', 'mice', 'summit', 'delegation', 'incentive', 'b2b', 'partner', 'agency', 'wholesale', 'business travel']
      },
      {
        id: 'info-careers',
        category: 'careers',
        heading: 'Careers at Star Plus Travel & Tourism LLC',
        priceAED: null,
        duration: 'Dubai & Colombo Positions',
        summary: `Join our growing travel consultancy, visa operations, and ticketing teams across Dubai and Colombo. Apply directly online with your CV.`,
        bullets: [
          `Open roles in Travel Consulting, Ticketing (GDS/Amadeus), Visa Operations & Digital Marketing`,
          `Submit applications directly on our Careers portal`
        ],
        url: '/careers.html',
        actionLabel: 'View Open Positions →',
        tags: ['career', 'job', 'vacancy', 'hiring', 'work', 'apply', 'cv', 'resume', 'employment']
      },
      {
        id: 'info-custom-itinerary',
        category: 'package',
        heading: '100% Custom Tailor-Made Itinerary Planner',
        priceAED: null,
        duration: 'Custom Quote in Under 5 Minutes',
        summary: `Every Star Plus holiday package can be tailored to your exact travel dates, hotel star rating (4★ boutique, 5★ luxury, or private pool villa), family/kid-friendly pace, and flight preferences.`,
        bullets: [
          `Adjust nights per city, upgrade resorts, or combine multi-country stops`,
          `Subsidized child rates and private high-roof vans for families & groups`
        ],
        url: '/index.html#itinerary-planner',
        actionLabel: 'Open Custom Trip Planner →',
        tags: ['custom', 'customize', 'customise', 'tailor', 'bespoke', 'itinerary', 'family', 'kids', 'group']
      }
    ];

    // Also index any additional packages from window.STARPLUS_PACKAGES / DESTINATION_COUNTRY_PACKAGES / POPULAR_DESTINATIONS
    try {
      if (typeof window !== 'undefined' && Array.isArray(window.STARPLUS_POPULAR_DESTINATIONS)) {
        window.STARPLUS_POPULAR_DESTINATIONS.forEach(slide => {
          if (!slide || !slide.title) return;
          chunks.push({
            id: `dest-${slide.id}`,
            category: 'destination',
            heading: `${slide.title} — ${slide.subtitle || 'Curated Tour'}`,
            priceAED: slide.priceAED || null,
            duration: slide.duration || null,
            summary: slide.description || '',
            bullets: Array.isArray(slide.highlights) ? slide.highlights.slice(0, 4) : [],
            url: '/destinations.html',
            actionLabel: `Explore ${slide.title} →`,
            tags: [slide.title.toLowerCase(), (slide.countryKey || '').toLowerCase(), (slide.category || '').toLowerCase()]
          });
        });
      }
    } catch (_) {}

    return chunks;
  }

  /**
   * Automatic Site Knowledge Indexer:
   * Crawls internal HTML pages asynchronously via fetch + DOMParser, extracts sections,
   * headings, prices, durations, bullet points, and FAQs, and caches in sessionStorage.
   */
  class SiteKnowledgeIndexer {
    constructor() {
      this.crawledChunks = [];
      this.isIndexed = false;
      this.indexingPromise = null;
    }

    loadCached() {
      try {
        const raw = sessionStorage.getItem(SESSION_INDEX_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            this.crawledChunks = parsed;
            this.isIndexed = true;
            return true;
          }
        }
      } catch (_) {}
      return false;
    }

    saveCache(chunks) {
      try {
        sessionStorage.setItem(SESSION_INDEX_KEY, JSON.stringify(chunks));
      } catch (_) {}
    }

    async ensureIndexed() {
      if (this.isIndexed) return this.crawledChunks;
      if (this.loadCached()) return this.crawledChunks;
      if (this.indexingPromise) return this.indexingPromise;

      this.indexingPromise = this.crawlAllPages();
      return this.indexingPromise;
    }

    async crawlAllPages() {
      if (typeof window === 'undefined' || typeof DOMParser === 'undefined' || typeof fetch === 'undefined') {
        this.isIndexed = true;
        return [];
      }

      const extracted = [];

      // Also refresh live pricing from /api/pricing if available
      try {
        fetch('/api/pricing', { method: 'GET', headers: { Accept: 'application/json' } })
          .then(r => (r.ok ? r.json() : null))
          .then(data => {
            if (data && data.visas && typeof localStorage !== 'undefined') {
              localStorage.setItem('starplus_live_pricing_v1', JSON.stringify(data));
            }
          })
          .catch(() => {});
      } catch (_) {}

      const tasks = INTERNAL_PAGES.map(async (pageInfo) => {
        try {
          const res = await fetch(pageInfo.url, { credentials: 'same-origin' });
          if (!res.ok) return;
          const html = await res.text();
          const doc = new DOMParser().parseFromString(html, 'text/html');
          const pageChunks = this.parseDocumentChunks(doc, pageInfo);
          extracted.push(...pageChunks);
        } catch (_) {
          // Gracefully ignore unreachable optional pages
        }
      });

      await Promise.allSettled(tasks);

      // Deduplicate by heading + url
      const seen = new Set();
      const unique = [];
      for (const ch of extracted) {
        const key = `${ch.url}|${ch.heading}`.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          unique.push(ch);
        }
      }

      this.crawledChunks = unique;
      this.isIndexed = true;
      if (unique.length > 0) {
        this.saveCache(unique);
      }
      return unique;
    }

    parseDocumentChunks(doc, pageInfo) {
      const results = [];
      const pageTitle = (doc.querySelector('title')?.textContent || pageInfo.label).replace(/\s+/g, ' ').trim();

      // 1. Extract FAQ items (buttons + answer panels)
      doc.querySelectorAll('#faq .glass-card, .faq-item, details').forEach((faqEl, idx) => {
        const qEl = faqEl.querySelector('button span, summary, h3, h4');
        const aEl = faqEl.querySelector('div[data-i18n], p, .faq-answer') || faqEl.querySelectorAll('div')[1];
        const qText = qEl ? qEl.textContent.replace(/\s+/g, ' ').trim() : '';
        const aText = aEl ? aEl.textContent.replace(/\s+/g, ' ').trim() : '';
        if (qText && aText && aText.length > 20) {
          results.push({
            id: `crawl-faq-${pageInfo.url}-${idx}`,
            category: 'faq',
            pageTitle,
            heading: qText,
            priceAED: this.extractPriceAED(aText),
            duration: this.extractDuration(aText),
            summary: aText.slice(0, 320),
            bullets: [],
            url: pageInfo.url === '/index.html' ? '/index.html#faq' : pageInfo.url,
            actionLabel: `${pageInfo.defaultAction} →`,
            tags: []
          });
        }
      });

      // 2. Extract structured cards & sections (<section> or cards with h2/h3)
      doc.querySelectorAll('section').forEach((sec, sIdx) => {
        const secId = sec.getAttribute('id');
        if (secId === 'testimonials' || secId === 'dwellModalOverlay') return;
        const headingEl = sec.querySelector('h1, h2, h3');
        if (!headingEl) return;
        const heading = headingEl.textContent.replace(/\s+/g, ' ').trim();
        if (!heading || heading.length < 4 || /Travelers who|Need a hand/i.test(heading)) return;

        // Check individual service/visa/office cards inside the section first
        const subCards = sec.querySelectorAll('article, .glass-card, [class*="rounded-2xl"], [class*="rounded-3xl"]');
        if (subCards.length >= 2 && subCards.length <= 12) {
          subCards.forEach((card, cIdx) => {
            const cHead = card.querySelector('h3, h4')?.textContent?.replace(/\s+/g, ' ').trim();
            if (!cHead || cHead.length < 4 || cHead === heading) return;
            const paragraphs = Array.from(card.querySelectorAll('p'))
              .map(p => p.textContent.replace(/\s+/g, ' ').trim())
              .filter(t => t.length > 18);
            const lis = Array.from(card.querySelectorAll('li'))
              .map(li => li.textContent.replace(/\s+/g, ' ').trim())
              .filter(t => t.length > 4 && t.length < 140)
              .slice(0, 4);
            const rawCardText = card.textContent.replace(/\s+/g, ' ').trim();
            if (paragraphs.length === 0 && lis.length === 0) return;

            results.push({
              id: `crawl-card-${pageInfo.url}-${sIdx}-${cIdx}`,
              category: 'page-card',
              pageTitle,
              heading: cHead,
              priceAED: this.extractPriceAED(rawCardText),
              duration: this.extractDuration(rawCardText),
              summary: (paragraphs[0] || lis.join(' • ')).slice(0, 280),
              bullets: lis,
              url: secId ? `${pageInfo.url}#${secId}` : pageInfo.url,
              actionLabel: `${pageInfo.defaultAction} →`,
              tags: []
            });
          });
        } else {
          const desc = Array.from(sec.querySelectorAll('p'))
            .map(p => p.textContent.replace(/\s+/g, ' ').trim())
            .filter(t => t.length > 25)
            .slice(0, 2)
            .join(' ');
          const lis = Array.from(sec.querySelectorAll('li'))
            .map(li => li.textContent.replace(/\s+/g, ' ').trim())
            .filter(t => t.length > 5 && t.length < 140)
            .slice(0, 4);
          if (!desc && lis.length === 0) return;
          const rawSecText = sec.textContent.replace(/\s+/g, ' ').trim();
          results.push({
            id: `crawl-sec-${pageInfo.url}-${sIdx}`,
            category: 'section',
            pageTitle,
            heading,
            priceAED: this.extractPriceAED(rawSecText),
            duration: this.extractDuration(rawSecText),
            summary: desc.slice(0, 280),
            bullets: lis,
            url: secId ? `${pageInfo.url}#${secId}` : pageInfo.url,
            actionLabel: `${pageInfo.defaultAction} →`,
            tags: []
          });
        }
      });

      return results;
    }

    extractPriceAED(text) {
      if (!text) return null;
      const m = text.match(/(?:AED\s*([\d,]{2,6})|([\d,]{2,6})\s*AED)/i);
      if (!m) return null;
      const val = parseInt((m[1] || m[2]).replace(/,/g, ''), 10);
      return isNaN(val) ? null : val;
    }

    extractDuration(text) {
      if (!text) return null;
      const m = text.match(/\b(\d+\s*Days?\s*\/?\s*\d*\s*Nights?|\d+[–-]\d+\s*Hours?|Same[- ]Day|24\s*Hours?)\b/i);
      return m ? m[1] : null;
    }
  }

  /**
   * Smart Conversational Engine (100% Client-Side, Zero Paid APIs)
   */
  class ConversationalEngine {
    constructor() {
      this.kb = KNOWLEDGE_BASE;
      this.indexer = new SiteKnowledgeIndexer();
      this.chatHistory = [];
      this.lastMatchedChunks = [];

      // Kick off background site indexing immediately so cache is warm before first message
      if (typeof window !== 'undefined') {
        setTimeout(() => {
          this.indexer.ensureIndexed().catch(() => {});
        }, 120);
      }
    }

    clearHistory() {
      this.chatHistory = [];
      this.lastMatchedChunks = [];
    }

    isSinhala(text) {
      return /[\u0D80-\u0DFF]/.test(text);
    }

    /**
     * Detect natural greetings, small talk, gratitude, and identity questions
     */
    matchSmallTalk(rawQuery, lang) {
      const q = rawQuery.trim().toLowerCase().replace(/[!?.,]+$/g, '');

      // 1. Pure Greetings ("hi", "hello", "hey dinu", "good morning", "assalamualaikum", "ayubowan")
      const greetingRegex = /^(hi|hello|hey|hiya|hola|salam|assalamualaikum|good\s*(morning|afternoon|evening|day)|ayubowan|ආයුබෝවන්|හෙලෝ)(\s+(dinu|there|team|star\s*plus))?$/i;
      if (greetingRegex.test(q)) {
        if (lang === 'si') {
          return {
            text: `ආයුබෝවන්! 👋 Star Plus Travel වෙත සාදරයෙන් පිළිගනිමු. ඔබ අද සොයන්නේ නිවාඩු පැකේජයක්, UAE වීසා සහයක් හෝ ගුවන් තොටුපළ ප්‍රවාහන සේවාවක්ද?`,
            actionLabel: null,
            actionUrl: null,
            isSmallTalk: true,
            chips: [
              { label: 'UAE සංචාරක වීසා', query: 'UAE වීසා අවශ්‍යතා සහ ගාස්තු මොනවාද?' },
              { label: 'ශ්‍රී ලංකා සංචාර', query: 'ශ්‍රී ලංකා සංචාරක පැකේජ සහ මිල ගණන් කියන්න' },
              { label: 'ගුවන් තොටුපළ ප්‍රවාහන', query: 'ගුවන් ප්‍රවේශපත්‍ර සහ ප්‍රවාහන පහසුකම් සපයනවාද?' }
            ]
          };
        }
        let salutation = 'Hi there! 👋';
        if (q.includes('morning')) salutation = 'Good morning! ☀️';
        else if (q.includes('afternoon')) salutation = 'Good afternoon! 👋';
        else if (q.includes('evening')) salutation = 'Good evening! ✨';
        else if (q.includes('salam') || q.includes('assalam')) salutation = 'Wa Alaikum Assalam! 👋';

        return {
          text: `${salutation} Welcome to Star Plus Travel. Are you looking for a holiday package, UAE visa assistance, or airport transfers today?`,
          actionLabel: null,
          actionUrl: null,
          isSmallTalk: true,
          chips: [
            { label: 'UAE Tourist Visas', query: 'What are the UAE Visa options and prices?' },
            { label: 'Holiday Packages', query: 'What holiday packages and destinations do you offer?' },
            { label: 'Airport Transfers', query: 'Do you arrange flights and airport transfers?' }
          ]
        };
      }

      // 2. "How are you?"
      if (/^(how are you|how's it going|how are u|how r u)(\s+dinu)?$/i.test(q)) {
        return {
          text: `I'm doing wonderfully, thank you for asking! 😊 Ready to help you plan your next getaway or sort out a visa in minutes. Where are you thinking of traveling?`,
          actionLabel: null,
          actionUrl: null,
          isSmallTalk: true
        };
      }

      // 3. Gratitude ("thanks", "thank you", "awesome", "perfect", "great")
      if (/^(thanks|thank you|thank u|thx|ty|many thanks|appreciate it|awesome|great|perfect|nice|cool|ok thanks|okay thank you|ස්තූතියි)(\s+dinu|\s+so much|\s+a lot)?$/i.test(q)) {
        if (lang === 'si') {
          return {
            text: `ඔබටත් බොහොම ස්තූතියි! 😊 තවත් පැකේජයක්, වීසා විස්තරයක් හෝ මිල ගණන් දැනගැනීමට අවශ්‍ය නම් ඕනෑම මොහොතක මගෙන් අසන්න.`,
            actionLabel: null,
            actionUrl: null,
            isSmallTalk: true
          };
        }
        return {
          text: `You're very welcome! 😊 Let me know if you'd like to check another destination, compare visa options, or lock in your travel dates on WhatsApp.`,
          actionLabel: null,
          actionUrl: null,
          isSmallTalk: true
        };
      }

      // 4. Goodbye
      if (/^(bye|goodbye|see you|see ya|good night|cya)$/i.test(q)) {
        return {
          text: `Safe travels! ✈️ Whenever you're ready to plan your next trip, I'm right here—or message our Dubai & Colombo team anytime on WhatsApp.`,
          actionLabel: null,
          actionUrl: null,
          isSmallTalk: true
        };
      }

      // 5. Identity ("Who are you?", "What is your name?", "Who am I speaking with?")
      if (/\b(who are you|your name|who am i speaking|who am i talking|are you a bot|are you real|who is dinu)\b/i.test(q) || q === 'dinu' || /ඔබ කවුද|නම මොකක්ද/.test(q)) {
        if (lang === 'si') {
          return {
            text: `ආයුබෝවන්! මම **Dinu** 😊 — Star Plus Travel & Tourism LLC හි ඔබගේ සංචාරක සහයකයා. අපගේ සියලුම සංචාරක පැකේජ, සජීවී වීසා ගාස්තු, Tabby පහසු ගෙවීම් සහ කාර්යාල විස්තර මට ක්ෂණිකව ලබාදිය හැක. ඔබට දැනගැනීමට අවශ්‍ය කුමක්ද?`,
            actionLabel: 'පැකේජ බලන්න →',
            actionUrl: '/packages.html'
          };
        }
        return {
          text: `Hi! I'm **Dinu** 😊 — your Star Plus Travel assistant. I have live access to all our holiday packages, UAE & international visa rates, 0% Tabby installment plans, and Dubai/Colombo office details. What can I look up for you?`,
          actionLabel: 'Browse Holiday Packages →',
          actionUrl: '/packages.html'
        };
      }

      // 6. Broad "What can you do?" / "What packages do you have?" overview
      if (/\b(what can you do|do for me|capabilities|all packages|what packages|which countries|what destinations)\b/i.test(q) || /සේවාවන් මොනවාද/.test(q)) {
        const live = getLivePricingSnapshot();
        const slP = formatLivePrice((live?.packages?.sriLankaScenic?.priceAED) || 1890);
        const azP = formatLivePrice((live?.packages?.bakuAzerbaijan?.priceAED) || 2150);
        const geP = formatLivePrice((live?.packages?.georgiaKazbegi?.priceAED) || 2250);
        const mvP = formatLivePrice(3850);
        const v30 = formatLivePrice((live?.visas?.uae30Day?.priceAED) || 380);
        if (lang === 'si') {
          return {
            text: `මම **Dinu**, ඔබට පහත ඕනෑම සේවාවක් සඳහා සජීවී මිල ගණන් සහ විස්තර ලබාදිය හැක:\n\n• **නිවාඩු පැකේජ:** ශ්‍රී ලංකාව (${slP} සිට), අසර්බයිජාන්/බාකු (${azP}), ජෝර්ජියාව (${geP}), මාලදිවයින (${mvP}), ඩුබායි, බාලි සහ තුර්කිය.\n• **වීසා සේවා:** දින 30/60 UAE වීසා (${v30} සිට), Oman බස් වීසා මාරුව, 10-වසරක Golden Visa සහ Schengen වීසා සහය.\n• **ගුවන් ටිකට්පත්, VIP ප්‍රවාහන සහ 0% Tabby** මාස 4ක පහසු ගෙවීම්.\n\nඔබ කැමති රට හෝ සේවාව සඳහන් කරන්න!`,
            actionLabel: 'සියලුම පැකේජ බලන්න →',
            actionUrl: '/packages.html'
          };
        }
        return {
          text: `Here's a quick look at what I can help you plan right away:\n\n• **Holiday Packages:** Sri Lanka (from ${slP}), Baku & Azerbaijan (${azP}), Georgia (${geP}), Dubai & Abu Dhabi (${formatLivePrice(1850)}), Maldives Overwater Villas (${mvP}), Bali, Turkey & Premium Umrah.\n• **Visa Services:** 30 & 60-Day UAE Tourist Visas (from ${v30}), Same-Day Oman/A2A Visa Change, 10-Year UAE Golden Visa & Schengen File Prep.\n• **Flights, VIP Chauffeurs & 0% Tabby:** Worldwide ticketing, 24/7 DXB/BIA airport transfers, and interest-free split-in-4 payments.\n\nWhich destination or visa would you like details on?`,
          actionLabel: 'Explore All Packages →',
          actionUrl: '/packages.html'
        };
      }

      return null;
    }

    /**
     * Score every indexed website chunk against the user's parsed signals
     */
    rankChunks(signals, allChunks) {
      const { clean, baseTokens, expandedTokens, asksPrice, asksDuration, asksDocs, asksCustomize } = signals;
      if (baseTokens.length === 0 && !asksPrice) return [];

      const scored = [];

      for (const chunk of allChunks) {
        let score = 0;
        const headLower = (chunk.heading || '').toLowerCase();
        const sumLower = (chunk.summary || '').toLowerCase();
        const bulletsLower = (chunk.bullets || []).join(' ').toLowerCase();
        const tagsLower = (chunk.tags || []).join(' ').toLowerCase();
        const combined = `${headLower} ${tagsLower} ${sumLower} ${bulletsLower}`;

        // Exact phrase match in heading or tags
        if (clean.length >= 4 && (headLower.includes(clean) || tagsLower.includes(clean))) {
          score += 18;
        }

        // Primary user tokens (high weight)
        for (const tok of baseTokens) {
          if (tok.length < 2) continue;
          const wordRe = new RegExp(`\\b${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i');
          if (wordRe.test(headLower)) score += 9;
          if (wordRe.test(tagsLower)) score += 8;
          if (wordRe.test(sumLower)) score += 4;
          if (wordRe.test(bulletsLower)) score += 3;
        }

        // Synonym-expanded tokens (supporting weight)
        for (const syn of expandedTokens) {
          if (baseTokens.includes(syn) || syn.length < 3) continue;
          if (headLower.includes(syn)) score += 3.5;
          else if (tagsLower.includes(syn)) score += 3;
          else if (combined.includes(syn)) score += 1.5;
        }

        // Boost core curated chunks slightly over raw scraped duplicates when tied
        if (!String(chunk.id).startsWith('crawl-') && score > 0) {
          score += 2.5;
        }

        // Intent-specific boosts
        if (score > 0) {
          if (asksPrice && (chunk.priceAED || chunk.secondaryPriceNote)) score += 3;
          if (asksDuration && chunk.duration) score += 2;
          if (asksDocs && chunk.category === 'visa') score += 3;
          if (asksCustomize && chunk.id === 'info-custom-itinerary') score += 5;
        }

        if (score >= 4) {
          scored.push({ chunk, score });
        }
      }

      scored.sort((a, b) => b.score - a.score);

      // Deduplicate near-identical headings
      const picked = [];
      const seenHeadings = new Set();
      for (const item of scored) {
        const normH = item.chunk.heading.toLowerCase().slice(0, 28);
        if (!seenHeadings.has(normH)) {
          seenHeadings.add(normH);
          picked.push(item.chunk);
        }
        if (picked.length >= 3) break;
      }

      return picked;
    }

    /**
     * Synthesize a clear, natural, tailored multi-section response
     */
    composeTailoredAnswer(rawQuery, signals, matchedChunks, lang) {
      const primary = matchedChunks[0];
      const secondary = matchedChunks.slice(1, 2); // Keep concise & readable

      const lines = [];

      // Conversational opening tailored to user's intent
      if (signals.asksPrice && (primary.secondaryPriceNote || primary.priceAED)) {
        const priceHeadline = primary.secondaryPriceNote || `Starting from **${formatLivePrice(primary.priceAED)}**`;
        lines.push(`Here are the current rates for **${primary.heading}**:\n\n**${priceHeadline}**${primary.duration ? ` • *${primary.duration}*` : ''}`);
      } else {
        const metaParts = [];
        if (primary.secondaryPriceNote) metaParts.push(primary.secondaryPriceNote);
        else if (primary.priceAED) metaParts.push(`From ${formatLivePrice(primary.priceAED)}`);
        if (primary.duration) metaParts.push(primary.duration);

        lines.push(`**${primary.heading}**${metaParts.length ? `\n*${metaParts.join(' • ')}*` : ''}\n\n${primary.summary}`);
      }

      if (Array.isArray(primary.bullets) && primary.bullets.length > 0) {
        lines.push(primary.bullets.map(b => `• ${b}`).join('\n'));
      }

      // If a strong distinct second section also matched (e.g., user asked "Sri Lanka tour and visa")
      if (secondary.length > 0 && secondary[0].category !== primary.category) {
        const sec = secondary[0];
        const secPrice = sec.secondaryPriceNote || (sec.priceAED ? `From ${formatLivePrice(sec.priceAED)}` : '');
        lines.push(`**Also relevant — ${sec.heading}:** ${sec.summary}${secPrice ? ` (${secPrice})` : ''}`);
      }

      // Friendly natural concierge closing
      if (primary.category === 'visa') {
        lines.push(`Would you like to start your application on WhatsApp? You only need a clear passport scan and photo to begin.`);
      } else if (primary.category === 'package' || primary.category === 'destination') {
        lines.push(`Every itinerary is 100% customizable (with 0% Tabby 4-month installments available). Share your travel dates or group size and we'll tailor a quote!`);
      } else if (primary.category === 'office') {
        lines.push(`Feel free to drop by our Deira office or message our WhatsApp desk directly below for instant assistance.`);
      }

      return {
        text: lines.join('\n\n'),
        actionLabel: primary.actionLabel || 'View Details →',
        actionUrl: primary.url || '/packages.html',
        handoffTopic: rawQuery
      };
    }

    /**
     * Call /api/dinu-chat (Gemini 3.8 Flash -> Gemini 3.5 Flash Lite -> Groq GPT-OSS 120B/20B -> { fallback: true })
     */
    async callServerlessDinuApi(query, priorHistory, lang) {
      if (typeof fetch === 'undefined') return null;
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 9500) : null;
      try {
        const activeCurrency = (typeof window !== 'undefined' && (window.currentCurrency || (typeof localStorage !== 'undefined' && localStorage.getItem('starplus_currency')))) || 'AED';
        const res = await fetch('/api/dinu-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: query,
            history: priorHistory.slice(-4),
            lang,
            activeCurrency: String(activeCurrency).toUpperCase(),
            livePricing: getLivePricingSnapshot()
          }),
          ...(controller ? { signal: controller.signal } : {})
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (data && !data.fallback && typeof data.reply === 'string' && data.reply.trim()) {
          return {
            text: data.reply.trim(),
            actionLabel: data.actionLabel || null,
            actionUrl: data.actionUrl || null,
            handoffTopic: query,
            isSmallTalk: Boolean(data.isSmallTalk),
            chips: Array.isArray(data.chips) ? data.chips : null,
            provider: data.provider || 'api'
          };
        }
        return null;
      } catch (_) {
        return null;
      } finally {
        if (timeoutId) clearTimeout(timeoutId);
      }
    }

    /**
     * Main Turn Processor:
     * Connects to /api/dinu-chat (Fast-Path -> Gemini Free Tier -> Groq Burst Failover)
     * and falls back seamlessly to the local Full-Website Indexer when { fallback: true }.
     */
    async processUserTurn(rawQuery, languageOverride) {
      const query = String(rawQuery || '').trim();
      const priorHistory = this.chatHistory.slice(-4);
      this.chatHistory.push({ role: 'user', content: query });
      const lang = languageOverride || (this.isSinhala(query) ? 'si' : 'en');

      // 1. Query /api/dinu-chat (4-layer serverless waterfall)
      const apiReply = await this.callServerlessDinuApi(query, priorHistory, lang);
      if (apiReply) {
        this.chatHistory.push({ role: 'assistant', content: apiReply.text });
        return apiReply;
      }

      // 2. Local Fallback Layer: Natural greetings, gratitude, farewells & identity
      const smallTalk = this.matchSmallTalk(query, lang);
      if (smallTalk) {
        this.chatHistory.push({ role: 'assistant', content: smallTalk.text });
        return {
          ...smallTalk,
          handoffTopic: query
        };
      }

      // 2. Ensure full-website index is ready (instant from sessionStorage after first load)
      const crawled = await this.indexer.ensureIndexed();
      const allChunks = [...buildCoreKnowledgeChunks(), ...crawled];

      // 3. Parse signals & rank website sections
      const signals = extractQuerySignals(query);
      let matched = this.rankChunks(signals, allChunks);

      // 4. Multi-turn follow-up context: if user asks "how much is it?" / "what's included?" / "how many days?"
      // with no new subject tokens, answer using the previous turn's matched topic!
      if (matched.length === 0 && this.lastMatchedChunks.length > 0 && (signals.asksPrice || signals.asksDuration || signals.asksDocs || signals.asksCustomize || query.split(/\s+/).length <= 5)) {
        matched = this.lastMatchedChunks;
      }

      if (matched.length > 0) {
        this.lastMatchedChunks = matched;
        const response = this.composeTailoredAnswer(query, signals, matched, lang);
        this.chatHistory.push({ role: 'assistant', content: response.text });
        return response;
      }

      // 5. Smart Clarification Fallback (zero matching sections)
      const fallbackText = lang === 'si'
        ? `ඔබට නිවැරදිම තොරතුරු ලබාදීමට මම කැමතියි! 😊 කරුණාකර ඔබ සොයන්නේ කුමන රටක සංචාරයක් හෝ වීසා සේවාවක් ගැනදැයි සඳහන් කරන්න, නැතහොත් පහත මාතෘකාවක් තෝරන්න:`
        : `I'd love to pull up the exact rates and details for you! 😊 Could you let me know which destination or service you have in mind, or pick a topic below?`;

      const fallbackChips = lang === 'si'
        ? [
            { label: 'UAE Tourist Visas', query: 'UAE වීසා අවශ්‍යතා සහ ගාස්තු මොනවාද?' },
            { label: 'Sri Lanka Tours', query: 'ශ්‍රී ලංකා සංචාරක පැකේජ ගැන කියන්න' },
            { label: 'Airport Transfers', query: 'ගුවන් තොටුපළ ප්‍රවාහන සහ ගුවන් ටිකට්පත්' },
            { label: 'Contact & Location', query: 'Star Plus කාර්යාල ලිපිනය සහ දුරකථන අංක' }
          ]
        : [
            { label: 'UAE Tourist Visas', query: 'What are the UAE Tourist Visa options and prices?' },
            { label: 'Sri Lanka Tours', query: 'Tell me about your Sri Lanka tour packages and prices' },
            { label: 'Airport Transfers', query: 'Do you arrange flights and VIP airport transfers?' },
            { label: 'Contact & Location', query: 'Where are your Dubai and Sri Lanka offices located?' }
          ];

      this.chatHistory.push({ role: 'assistant', content: fallbackText });
      return {
        text: fallbackText,
        actionLabel: null,
        actionUrl: null,
        handoffTopic: query,
        chips: fallbackChips
      };
    }
  }

  return {
    KNOWLEDGE_BASE,
    SiteKnowledgeIndexer,
    ConversationalEngine,
    engineInstance: new ConversationalEngine()
  };
});
