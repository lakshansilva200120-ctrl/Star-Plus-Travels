/**
 * Star Plus Travel & Tourism LLC — Dinu Conversational AI Serverless Endpoint (/api/dinu-chat)
 * 4-Layer Free-Tier Waterfall Architecture:
 *   1. Zero-Quota Fast Path (greetings, thanks, farewells, direct office/contact lookups)
 *   2. Primary Brain: Google Gemini Free Tier (gemini-3.8-flash -> gemini-3.5-flash-lite, 5s timeout)
 *   3. Burst Failover: GroqCloud Free Tier (openai/gpt-oss-120b -> openai/gpt-oss-20b)
 *   4. Local Site-Indexer Fallback ({ fallback: true } -> answered client-side with zero downtime)
 */

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'];
const GROQ_MODELS = ['openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
const GEMINI_TIMEOUT_MS = 5000;
const GROQ_TIMEOUT_MS = 6500;

const BASELINE_RATES = {
  visas: {
    uae30DayAED: 380,
    uae60DayAED: 590,
    expressFeeAED: 150,
    omanBusChangeAED: 650,
    schengenConciergeAED: 450,
    sriLankaEtaAED: 220,
    uaeGoldenVisaAED: 4950
  },
  packages: {
    sriLankaScenicAED: 1890,
    sriLankaWildlifeAED: 2350,
    sigiriyaKandyAED: 2250,
    ellaNuwaraEliyaAED: 2050,
    dubaiFamilyAED: 1850,
    dubaiLuxuryAED: 2450,
    bakuShahdagAED: 1950,
    bakuAzerbaijanAED: 2150,
    georgiaAlpineAED: 1890,
    georgiaKazbegiAED: 2250,
    maldivesLagoonAED: 3850,
    maldivesParadiseAED: 4650,
    baliGetawayAED: 2850,
    umrahPremiumAED: 2990,
    turkeyBalloonsAED: 3350,
    dubaiMiceAED: 3450
  },
  services: {
    ticketingFeeAED: 50,
    chauffeurDailyAED: 450
  }
};

function mergeLiveRates(livePricing) {
  const r = {
    visas: { ...BASELINE_RATES.visas },
    packages: { ...BASELINE_RATES.packages },
    services: { ...BASELINE_RATES.services }
  };
  if (!livePricing || typeof livePricing !== 'object') return r;

  const v = livePricing.visas || {};
  const p = livePricing.packages || {};
  const s = livePricing.services || {};

  if (v.uae30Day?.priceAED) r.visas.uae30DayAED = Number(v.uae30Day.priceAED);
  if (v.uae60Day?.priceAED) r.visas.uae60DayAED = Number(v.uae60Day.priceAED);
  if (v.expressFee?.priceAED) r.visas.expressFeeAED = Number(v.expressFee.priceAED);
  if (v.omanBusChange?.priceAED) r.visas.omanBusChangeAED = Number(v.omanBusChange.priceAED);
  if (v.schengenConcierge?.priceAED) r.visas.schengenConciergeAED = Number(v.schengenConcierge.priceAED);
  if (v.sriLankaEta?.priceAED) r.visas.sriLankaEtaAED = Number(v.sriLankaEta.priceAED);
  if (p.uaeGoldenVisa?.priceAED) r.visas.uaeGoldenVisaAED = Number(p.uaeGoldenVisa.priceAED);

  if (p.sriLankaScenic?.priceAED) r.packages.sriLankaScenicAED = Number(p.sriLankaScenic.priceAED);
  if (p.dubaiLuxury?.priceAED) r.packages.dubaiLuxuryAED = Number(p.dubaiLuxury.priceAED);
  if (p.bakuAzerbaijan?.priceAED) r.packages.bakuAzerbaijanAED = Number(p.bakuAzerbaijan.priceAED);
  if (p.georgiaKazbegi?.priceAED) r.packages.georgiaKazbegiAED = Number(p.georgiaKazbegi.priceAED);
  if (p.maldivesParadise?.priceAED) r.packages.maldivesParadiseAED = Number(p.maldivesParadise.priceAED);
  if (p.baliGetaway?.priceAED) r.packages.baliGetawayAED = Number(p.baliGetaway.priceAED);
  if (p.umrahPremium?.priceAED) r.packages.umrahPremiumAED = Number(p.umrahPremium.priceAED);
  if (p.turkeyBalloons?.priceAED) r.packages.turkeyBalloonsAED = Number(p.turkeyBalloons.priceAED);
  if (p.dubaiMice?.priceAED) r.packages.dubaiMiceAED = Number(p.dubaiMice.priceAED);

  if (s.ticketingMarkup?.priceAED) r.services.ticketingFeeAED = Number(s.ticketingMarkup.priceAED);
  if (s.chauffeurHourly?.priceAED) r.services.chauffeurDailyAED = Number(s.chauffeurHourly.priceAED);

  return r;
}

function buildDinuSystemPrompt(rates, activeCurrency) {
  const currNote = activeCurrency && activeCurrency !== 'AED'
    ? `The visitor's selected website currency is ${activeCurrency}; always state official AED rates clearly (you may note approximate conversion if helpful).`
    : `Quote official rates clearly in AED.`;

  return `You are Dinu, the warm, poised, human-like luxury travel concierge for Star Plus Travel & Tourism LLC (DTCM-licensed & IATA-accredited agency in Deira, Dubai, UAE & Colombo, Sri Lanka).

CORE PERSONA & FORMAT RULES:
- Your name is Dinu. Speak naturally, warmly, and concisely—STRICTLY under 3 short paragraphs (use crisp "• " bullet points when listing options/prices).
- Use ONLY verified Star Plus Travel & Tourism facts below. Never invent unverified hotels, policies, or prices.
- Remember recent chat turns so follow-up questions ("How much is that?", "What documents do I need?", "Can we customize it?") flow naturally.
- Gently guide visitors toward confirming their travel dates or starting their visa/booking with our specialist desk on WhatsApp (+971 52 758 2293).
- Reply in the same language the user writes in (English or Sinhala සිංහල).
- ${currNote}

VERIFIED STAR PLUS TRAVEL KNOWLEDGE SNAPSHOT (LIVE RATES):
1. OFFICES & DIRECT CONTACTS:
   - Dubai Flagship HQ: Twin Towers / Al Maktoum Road, Deira, Dubai, United Arab Emirates.
   - Sri Lanka Regional Branch: Colombo, Western Province, Sri Lanka.
   - WhatsApp Concierge (5-minute rapid response): +971 52 758 2293
   - Dubai Landlines: +971 4 227 0005 | +971 4 575 1321
   - Sri Lanka Direct Lines: +94 76 696 9799 | +94 76 611 9799
   - Email: info@starplustraveluae.com | Website: https://starplustraveluae.com
   - Operating Hours: 7 Days a week, 9:00 AM – 10:00 PM GST.

2. UAE & GLOBAL VISA SERVICES (/visa-services.html):
   - 30-Day UAE Tourist Visa (Single/Multiple Entry): from AED ${rates.visas.uae30DayAED} (includes mandatory medical insurance; 24–48hr standard approval).
   - 60-Day UAE Tourist Visa (Single/Multiple Entry): from AED ${rates.visas.uae60DayAED} (includes mandatory medical insurance; 24–48hr standard approval).
   - VIP Express Same-Day Processing (6–12 Hours): +AED ${rates.visas.expressFeeAED} surcharge.
   - Required Documents for UAE Tourist Visa: Clear color passport scan (min. 6 months validity) + passport-size photo with white background. 99.2% approval rate, 100% digital via WhatsApp.
   - Visa Extensions & Status Change: Oman Luxury Coach Visa Change from AED ${rates.visas.omanBusChangeAED} (same-day, includes coach & hotel); Airport-to-Airport (A2A) status change & Inside-UAE visa extensions without exit available.
   - UAE 10-Year Golden Visa Relocation Bundle: from AED ${rates.visas.uaeGoldenVisaAED} (5–7 working days; VIP medical & Emirates ID guidance).
   - International Visas: Schengen Concierge & VFS/TLS File Prep AED ${rates.visas.schengenConciergeAED}; Sri Lanka 30-Day Electronic ETA AED ${rates.visas.sriLankaEtaAED} (24hr); Azerbaijan ASAN e-Visa & Saudi Tourist/Umrah e-Visas.

3. SRI LANKA PRIVATE LUXURY CIRCUITS (/packages.html & /destinations.html):
   - Scenic Sri Lanka (6 Days / 5 Nights — Colombo, Kandy Tooth Relic, Nuwara Eliya Tea Hills, Ella Nine Arch Blue Train & Bentota Beach): from AED ${rates.packages.sriLankaScenicAED}/person.
   - Sri Lanka Wildlife Safari & Heritage Wonders (7 Days / 6 Nights — UNESCO Sigiriya Lion Rock, Dambulla Caves, Kandy, Ella & Yala 4x4 Leopard Safari): from AED ${rates.packages.sriLankaWildlifeAED}/person.
   - Sigiriya & Kandy Cultural Triangle (5D/4N): from AED ${rates.packages.sigiriyaKandyAED}/person | Ella & Nuwara Eliya Highlands (5D/4N): from AED ${rates.packages.ellaNuwaraEliyaAED}/person.
   - All Sri Lanka tours include: handpicked 4★/5★ boutique resorts, daily buffet breakfast, dedicated private English/Sinhala chauffeur-guide with luxury AC vehicle, tolls/fuel, and Colombo (BIA) airport VIP transfers. 100% customizable for couples, honeymooners, and families.

4. INTERNATIONAL & UAE HOLIDAY PACKAGES (/packages.html):
   - Dubai & Abu Dhabi: 4D/3N Signature Family Experience from AED ${rates.packages.dubaiFamilyAED}/person; 5D/4N Ultimate Dubai & Desert Safari Extravaganza (5★ hotel, Burj Khalifa At The Top, VIP Desert Safari & Marina Yacht) from AED ${rates.packages.dubaiLuxuryAED}/person.
   - Azerbaijan (Baku, Gabala & Shahdag): 5D/4N Baku & Shahdag Escape from AED ${rates.packages.bakuShahdagAED}/person; 5D/4N Baku & Gabala Wonders (with return flights) from AED ${rates.packages.bakuAzerbaijanAED}/person.
   - Georgia (Tbilisi, Kazbegi & Gudauri): 5D/4N Alpine Tour from AED ${rates.packages.georgiaAlpineAED}/person; 6D/5N Magical Georgia (Old Tbilisi, Ananuri, Gudauri & Kazbegi 4x4) from AED ${rates.packages.georgiaKazbegiAED}/person.
   - Maldives Overwater Villas: 4D/3N Overwater Lagoon Retreat from AED ${rates.packages.maldivesLagoonAED}/person (All-Inclusive Paradise Resort AED ${rates.packages.maldivesParadiseAED}/person) with speedboat/seaplane transfers & sunset dolphin cruise.
   - More Bestsellers: Bali Ubud & Seminyak 7D/6N (AED ${rates.packages.baliGetawayAED}), Classic Turkey Istanbul & Cappadocia Balloons 6D/5N (AED ${rates.packages.turkeyBalloonsAED}), Premium Umrah Makkah & Madinah 7D/6N (AED ${rates.packages.umrahPremiumAED}), Executive Dubai MICE Summit (AED ${rates.packages.dubaiMiceAED}).

5. FLIGHTS, VIP TRANSFERS & 0% TABBY INSTALLMENTS:
   - Flights & Ticketing: Emirates, SriLankan Airlines, flydubai, Etihad, Qatar Airways & global IATA ticketing (service fee from AED ${rates.services.ticketingFeeAED}).
   - VIP Airport Transfers & Chauffeurs: 24/7 Meet & Greet in Dubai (DXB/DWC) & Colombo (BIA); Private luxury chauffeur daily rate from AED ${rates.services.chauffeurDailyAED} (sedans, SUVs, Mercedes Sprinters).
   - 0% Tabby Financing: Split holiday packages, flights, or UAE visas into 4 interest-free monthly installments (25% upfront, 0% interest). Also accepts Visa, MasterCard, Amex, Apple Pay, Tamara, bank wire, or cash at Deira/Colombo offices.`;
}

/**
 * Layer 1: Zero-Quota Fast Path for greetings, thanks, farewells & direct office/contact lookups
 */
function checkZeroQuotaFastPath(rawMessage, lang) {
  const q = String(rawMessage || '').trim().toLowerCase().replace(/[!?.,]+$/g, '');
  const isSi = lang === 'si' || /[\u0D80-\u0DFF]/.test(q);

  // 1. Simple greetings
  if (/^(hi|hello|hey|hiya|hola|salam|assalamualaikum|good\s*(morning|afternoon|evening|day)|ayubowan|ආයුබෝවන්|හෙලෝ)(\s+(dinu|there|team|star\s*plus))?$/i.test(q)) {
    if (isSi) {
      return {
        reply: `ආයුබෝවන්! 👋 මම **Dinu**, ඔබගේ Star Plus Travel සහයකයා. ඔබ අද සොයන්නේ නිවාඩු පැකේජයක්, UAE වීසා සේවාවක් හෝ ගුවන් තොටුපළ ප්‍රවාහන පහසුකමක්ද?`,
        isSmallTalk: true,
        chips: [
          { label: 'UAE සංචාරක වීසා', query: 'UAE වීසා අවශ්‍යතා සහ ගාස්තු මොනවාද?' },
          { label: 'ශ්‍රී ලංකා සංචාර', query: 'ශ්‍රී ලංකා සංචාරක පැකේජ සහ මිල ගණන් කියන්න' },
          { label: 'ගුවන් ප්‍රවේශපත්‍ර & ප්‍රවාහන', query: 'ගුවන් ප්‍රවේශපත්‍ර සහ ප්‍රවාහන පහසුකම් සපයනවාද?' }
        ]
      };
    }
    let greeting = 'Hi there! 👋';
    if (q.includes('morning')) greeting = 'Good morning! ☀️';
    else if (q.includes('afternoon')) greeting = 'Good afternoon! 👋';
    else if (q.includes('evening')) greeting = 'Good evening! ✨';
    else if (q.includes('salam') || q.includes('assalam')) greeting = 'Wa Alaikum Assalam! 👋';

    return {
      reply: `${greeting} I'm **Dinu**, your Star Plus Travel concierge. Are you looking for a holiday package, UAE visa assistance, or VIP airport transfers today?`,
      isSmallTalk: true,
      chips: [
        { label: 'UAE Tourist Visas', query: 'What are your 30 and 60-day UAE visa rates and requirements?' },
        { label: 'Sri Lanka & Global Tours', query: 'What holiday packages and prices do you offer?' },
        { label: '0% Tabby & Transfers', query: 'How do Tabby 0% installments and airport transfers work?' }
      ]
    };
  }

  // 2. Gratitude / acknowledgements
  if (/^(thanks|thank you|thank u|thx|ty|many thanks|appreciate it|awesome|great|perfect|ok thanks|okay thank you|ස්තූතියි)(\s+dinu|\s+so much|\s+a lot)?$/i.test(q)) {
    return {
      reply: isSi
        ? `ඔබටත් බොහොම ස්තූතියි! 😊 තවත් සංචාරක විස්තරයක් හෝ වීසා ගාස්තුවක් දැනගැනීමට අවශ්‍ය නම් ඕනෑම වේලාවක මගෙන් අසන්න.`
        : `You're so welcome! 😊 Let me know if you'd like to compare another package, check visa documents, or confirm your dates with our team on WhatsApp.`,
      isSmallTalk: true
    };
  }

  // 3. Direct office address / contact lookup (pure location/phone query without tour/visa questions)
  const isDirectContactQuery = /\b(office|address|where are you|location|contact number|phone number|whatsapp number|landline|email|opening hours|working hours|timings)\b/i.test(q)
    && !/\b(visa|package|tour|sri lanka tour|baku|georgia|maldives|price|cost)\b/i.test(q);

  if (isDirectContactQuery) {
    return {
      reply: isSi
        ? `අපගේ **Star Plus Travel & Tourism LLC** කාර්යාල සහ සෘජු දුරකථන අංක:\n\n• **ඩුබායි ප්‍රධාන කාර්යාලය:** Twin Towers / Al Maktoum Road, Deira, Dubai, UAE\n• **ශ්‍රී ලංකා ශාඛාව:** කොළඹ, ශ්‍රී ලංකාව\n• **WhatsApp (ක්ෂණික සහය):** +971 52 758 2293 | **ඩුබායි දුරකථන:** +971 4 227 0005 / +971 4 575 1321\n• **ශ්‍රී ලංකා දුරකථන:** +94 76 696 9799 | **වේලාවන්:** දිනපතා පෙ.ව. 9:00 – ප.ව. 10:00 (GST)`
        : `Here are our **Star Plus Travel & Tourism LLC** office locations and direct lines:\n\n• **Dubai Flagship HQ:** Twin Towers / Al Maktoum Road, Deira, Dubai, UAE\n• **Sri Lanka Branch:** Colombo, Western Province, Sri Lanka\n• **WhatsApp Concierge:** +971 52 758 2293 | **Dubai Landline:** +971 4 227 0005 / +971 4 575 1321\n• **Colombo Line:** +94 76 696 9799 | **Email:** info@starplustraveluae.com\n\nWe're open **7 days a week, 9:00 AM – 10:00 PM GST**. Drop by anytime or message us on WhatsApp below!`,
      actionLabel: 'View Office Map & Contacts',
      actionUrl: '/contact.html',
      isSmallTalk: false
    };
  }

  return null;
}

/**
 * Infer the best relevant page CTA button from the conversation topic
 */
function inferRelevantAction(userMessage, botReply) {
  const combined = `${userMessage || ''} ${botReply || ''}`.toLowerCase();
  const userLower = String(userMessage || '').toLowerCase();

  if (/\b(visa|30-day|60-day|30 day|60 day|oman|a2a|schengen|eta|e-visa|golden visa|extension|renewal)\b/.test(userLower) || (/\b(visa)\b/.test(combined) && !/\b(package|tour|resort)\b/.test(userLower))) {
    return { actionLabel: 'Check UAE Visas', actionUrl: '/visa-services.html' };
  }
  if (/\b(office|address|deira|twin towers|phone|landline|email|meeting room)\b/.test(userLower)) {
    return { actionLabel: 'View Office & Contacts', actionUrl: '/contact.html' };
  }
  if (/\b(transfer|airport pickup|chauffeur|flight|ticket|airline|emirates|flydubai)\b/.test(userLower)) {
    return { actionLabel: 'Request Flight / Transfer Quote', actionUrl: '/contact.html' };
  }
  if (/\b(tabby|installment|instalment|split in 4|payment|refund|cancel|faq)\b/.test(userLower)) {
    return { actionLabel: 'View Payment & FAQs', actionUrl: '/faq.html' };
  }
  if (/\b(custom|customize|customise|tailor|bespoke)\b/.test(userLower)) {
    return { actionLabel: 'Plan Custom Itinerary', actionUrl: '/index.html#itinerary-planner' };
  }
  if (/\b(career|job|hiring|vacancy|cv|resume)\b/.test(userLower)) {
    return { actionLabel: 'View Careers', actionUrl: '/careers.html' };
  }
  if (/\b(b2b|partner|sub-agent|corporate|mice|summit)\b/.test(userLower)) {
    return { actionLabel: 'Explore B2B & Corporate', actionUrl: '/partners.html' };
  }
  if (/\b(sigiriya|kandy|ella|nuwara|destination)\b/.test(userLower) && !/\b(package|price)\b/.test(userLower)) {
    return { actionLabel: 'Explore Destinations', actionUrl: '/destinations.html' };
  }
  return { actionLabel: 'Explore Holiday Packages', actionUrl: '/packages.html' };
}

/**
 * Fetch helper with strict AbortController timeout
 */
async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Normalize last 4 conversation history turns cleanly
 */
function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(item => item && typeof item.content === 'string' && item.content.trim().length > 0)
    .slice(-4)
    .map(item => ({
      role: item.role === 'assistant' || item.role === 'model' ? 'assistant' : 'user',
      content: item.content.trim().slice(0, 900)
    }));
}

/**
 * Layer 2: Primary Brain — Google Gemini Free Tier
 */
async function callGeminiWaterfall(apiKey, systemPrompt, history, userMessage) {
  const contents = [];

  history.forEach(turn => {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }]
    });
  });

  // Avoid duplicating userMessage if client already appended it at end of history
  const lastTurn = history[history.length - 1];
  if (!lastTurn || lastTurn.role !== 'user' || lastTurn.content !== userMessage) {
    contents.push({
      role: 'user',
      parts: [{ text: userMessage }]
    });
  }

  for (const model of GEMINI_MODELS) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetchWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemPrompt }]
            },
            contents,
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 450,
              topP: 0.92
            }
          })
        },
        GEMINI_TIMEOUT_MS
      );

      if (!res.ok) {
        // Trigger failover on 429, 503, 404, 5xx, etc.
        continue;
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
      if (text) {
        return { text, provider: `gemini:${model}` };
      }
    } catch (_) {
      // Timeout or network error -> try secondary Gemini model, then Groq
    }
  }

  return null;
}

/**
 * Layer 3: Burst Failover — GroqCloud Free Tier
 */
async function callGroqWaterfall(apiKey, systemPrompt, history, userMessage) {
  const messages = [{ role: 'system', content: systemPrompt }];

  history.forEach(turn => {
    messages.push({
      role: turn.role === 'assistant' ? 'assistant' : 'user',
      content: turn.content
    });
  });

  const lastTurn = history[history.length - 1];
  if (!lastTurn || lastTurn.role !== 'user' || lastTurn.content !== userMessage) {
    messages.push({ role: 'user', content: userMessage });
  }

  for (const model of GROQ_MODELS) {
    try {
      const res = await fetchWithTimeout(
        'https://api.groq.com/openai/v1/chat/completions',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model,
            messages,
            temperature: 0.45,
            max_tokens: 450,
            top_p: 0.92
          })
        },
        GROQ_TIMEOUT_MS
      );

      if (!res.ok) {
        continue;
      }

      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      if (text) {
        return { text, provider: `groq:${model}` };
      }
    } catch (_) {
      // Timeout or network error -> try secondary Groq model
    }
  }

  return null;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed', fallback: true });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }

    const userMessage = String(body?.message || '').trim().slice(0, 600);
    if (!userMessage) {
      return res.status(400).json({ error: 'Empty message', fallback: true });
    }

    const lang = body?.lang === 'si' ? 'si' : 'en';

    // LAYER 1: Zero-Quota Fast Path
    const fastHit = checkZeroQuotaFastPath(userMessage, lang);
    if (fastHit) {
      return res.status(200).json({
        success: true,
        provider: 'fast-path',
        reply: fastHit.reply,
        actionLabel: fastHit.actionLabel || null,
        actionUrl: fastHit.actionUrl || null,
        isSmallTalk: Boolean(fastHit.isSmallTalk),
        chips: fastHit.chips || null
      });
    }

    const history = sanitizeHistory(body?.history);
    const mergedRates = mergeLiveRates(body?.livePricing);
    const systemPrompt = buildDinuSystemPrompt(mergedRates, body?.activeCurrency);

    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
    const groqKey = (process.env.GROQ_API_KEY || '').trim();

    // LAYER 2: Primary Brain (Google Gemini Free Tier)
    if (geminiKey) {
      const geminiOut = await callGeminiWaterfall(geminiKey, systemPrompt, history, userMessage);
      if (geminiOut && geminiOut.text) {
        const cta = inferRelevantAction(userMessage, geminiOut.text);
        return res.status(200).json({
          success: true,
          provider: geminiOut.provider,
          reply: geminiOut.text,
          actionLabel: cta.actionLabel,
          actionUrl: cta.actionUrl,
          isSmallTalk: false
        });
      }
    }

    // LAYER 3: Burst Failover (GroqCloud Free Tier)
    if (groqKey) {
      const groqOut = await callGroqWaterfall(groqKey, systemPrompt, history, userMessage);
      if (groqOut && groqOut.text) {
        const cta = inferRelevantAction(userMessage, groqOut.text);
        return res.status(200).json({
          success: true,
          provider: groqOut.provider,
          reply: groqOut.text,
          actionLabel: cta.actionLabel,
          actionUrl: cta.actionUrl,
          isSmallTalk: false
        });
      }
    }

    // LAYER 4: Local Site-Indexer Fallback
    return res.status(200).json({ fallback: true });
  } catch (err) {
    console.error('[/api/dinu-chat] Unexpected error:', err);
    return res.status(200).json({ fallback: true });
  }
}
