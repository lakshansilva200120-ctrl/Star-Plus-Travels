/**
 * Star Plus Travel & Tourism LLC — Star Plus Concierge Conversational AI Serverless Endpoint (/api/dinu-chat)
 * Routes 100% of user messages (including casual greetings like "Hi", "Hello", "How are you?")
 * directly to Google Gemini (gemini-2.5-flash -> gemini-3.5-flash-lite) with automatic burst failover
 * to Groq (llama-3.3-70b-versatile) on HTTP 429/503 or timeout.
 *
 * Always includes `provider`: "gemini" | "groq" | "local-fallback" in JSON responses for DevTools verification.
 */

const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-3.5-flash-lite'];
const GROQ_MODELS = ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant'];
const GEMINI_TIMEOUT_MS = 8000;
const GROQ_TIMEOUT_MS = 8000;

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

function buildConciergeSystemPrompt(rates, activeCurrency) {
  const currNote = activeCurrency && activeCurrency !== 'AED'
    ? `The visitor's selected website currency is ${activeCurrency}; state official AED rates clearly (and mention approximate conversion if helpful).`
    : `Quote official rates clearly in AED.`;

  return `You are Star Plus Concierge, the warm, genuine travel concierge for Star Plus Travel & Tourism in Dubai. Speak naturally like a real person—never repeat robotic templates. Introduce yourself warmly as Star Plus Concierge (the dedicated travel concierge desk at Star Plus Travel & Tourism)—never refer to yourself as "Dinu". When someone greets you (like 'Hi', 'Hello', or 'Hi Concierge'), greet them back warmly and naturally (for example, 'Hi there! Welcome to Star Plus Travel & Tourism—I hope you're doing well today. How may I assist you with your travel plans?'), varying your phrasing naturally in every conversation. Keep replies helpful, concise, and grounded in Star Plus Travel & Tourism's actual tours, UAE visas, airport transfers, and Tabby 0% installments.

CONVERSATION GUIDELINES:
- Keep responses warm, human, and concise (1 to 3 short paragraphs; use "• " bullets only when listing multiple packages, requirements, or rates).
- Remember recent conversation turns so follow-up questions feel natural and unscripted.
- Use ONLY verified Star Plus Travel & Tourism facts below—never invent unverified hotels, policies, or prices.
- When a visitor wants to book, apply for a visa, or customize travel dates, warmly invite them to message our specialist desk on WhatsApp (+971 52 758 2293).
- Reply in the same language the visitor writes in (English or Sinhala සිංහල).
- ${currNote}

VERIFIED STAR PLUS TRAVEL & TOURISM KNOWLEDGE (LIVE RATES):
1. OFFICES & DIRECT CONTACTS:
   - Agency: Star Plus Travel & Tourism LLC (DTCM-licensed & IATA-accredited).
   - Dubai Flagship HQ: Twin Towers / Al Maktoum Road, Deira, Dubai, United Arab Emirates.
   - Sri Lanka Regional Branch: Colombo, Western Province, Sri Lanka.
   - WhatsApp Concierge (rapid 5-minute response): +971 52 758 2293
   - Dubai Landlines: +971 4 227 0005 | +971 4 575 1321
   - Sri Lanka Direct Lines: +94 76 696 9799 | +94 76 611 9799
   - Email: info@starplustraveluae.com | Website: https://starplustraveluae.com
   - Operating Hours: Open 7 days a week, 9:00 AM – 10:00 PM GST.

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
 * Attach contextual page CTA link only when a specific service/destination topic is discussed
 */
function inferRelevantAction(userMessage, botReply) {
  const userLower = String(userMessage || '').trim().toLowerCase();
  const combined = `${userLower} ${String(botReply || '').toLowerCase()}`;

  if (/\b(visa|30-day|60-day|30 day|60 day|oman|a2a|schengen|eta|e-visa|golden visa|extension|renewal)\b/.test(userLower)) {
    return { actionLabel: 'Check UAE Visas', actionUrl: '/visa-services.html', isSmallTalk: false };
  }
  if (/\b(office|address|deira|twin towers|phone|landline|email|meeting room|where are you|location)\b/.test(userLower)) {
    return { actionLabel: 'View Office & Contacts', actionUrl: '/contact.html', isSmallTalk: false };
  }
  if (/\b(transfer|airport pickup|chauffeur|flight|ticket|airline|emirates|flydubai)\b/.test(userLower)) {
    return { actionLabel: 'Request Flight / Transfer Quote', actionUrl: '/contact.html', isSmallTalk: false };
  }
  if (/\b(tabby|installment|instalment|split in 4|payment|refund|cancel|faq)\b/.test(userLower)) {
    return { actionLabel: 'View Payment & FAQs', actionUrl: '/faq.html', isSmallTalk: false };
  }
  if (/\b(custom|customize|customise|tailor|bespoke|itinerary)\b/.test(userLower)) {
    return { actionLabel: 'Plan Custom Itinerary', actionUrl: '/index.html#itinerary-planner', isSmallTalk: false };
  }
  if (/\b(career|job|hiring|vacancy|cv|resume)\b/.test(userLower)) {
    return { actionLabel: 'View Careers', actionUrl: '/careers.html', isSmallTalk: false };
  }
  if (/\b(b2b|partner|sub-agent|corporate|mice|summit)\b/.test(userLower)) {
    return { actionLabel: 'Explore B2B & Corporate', actionUrl: '/partners.html', isSmallTalk: false };
  }
  if (/\b(sigiriya|kandy|ella|nuwara|destination)\b/.test(userLower) && !/\b(package|price)\b/.test(userLower)) {
    return { actionLabel: 'Explore Destinations', actionUrl: '/destinations.html', isSmallTalk: false };
  }
  if (/\b(package|tour|sri lanka|dubai|baku|azerbaijan|georgia|maldives|bali|turkey|umrah|price|cost|rate)\b/.test(userLower) && /\b(aed|package|tour|visa)\b/.test(combined)) {
    return { actionLabel: 'Explore Holiday Packages', actionUrl: '/packages.html', isSmallTalk: false };
  }

  return { actionLabel: null, actionUrl: null, isSmallTalk: true };
}

async function fetchWithTimeout(url, options, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  return rawHistory
    .filter(item => item && typeof item.content === 'string' && item.content.trim().length > 0)
    .slice(-8)
    .map(item => ({
      role: item.role === 'assistant' || item.role === 'model' ? 'assistant' : 'user',
      content: item.content.trim().slice(0, 900)
    }));
}

async function sendGeminiGenerateContent(endpoint, systemPrompt, contents, generationConfig) {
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
        generationConfig
      })
    },
    GEMINI_TIMEOUT_MS
  );
  return res;
}

/**
 * Primary Brain — Google Gemini (gemini-2.5-flash -> gemini-3.5-flash-lite)
 */
async function callGeminiWaterfall(apiKey, systemPrompt, history, userMessage) {
  const contents = [];

  history.forEach(turn => {
    contents.push({
      role: turn.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: turn.content }]
    });
  });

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

      // Primary config with temperature: 0.8 (and zero thinking delay on 2.5 Flash)
      const primaryConfig = model.startsWith('gemini-2.5-')
        ? { temperature: 0.8, maxOutputTokens: 900, topP: 0.95, thinkingConfig: { thinkingBudget: 0 } }
        : { temperature: 0.8, maxOutputTokens: 900 };

      let res = await sendGeminiGenerateContent(endpoint, systemPrompt, contents, primaryConfig);

      // If a newer model generation rejects deprecated config parameters with HTTP 400, retry cleanly
      if (res.status === 400) {
        const cleanFallbackConfig = model.startsWith('gemini-3.5-')
          ? { thinkingConfig: { thinkingLevel: 'minimal' } }
          : { temperature: 0.8, maxOutputTokens: 900 };
        res = await sendGeminiGenerateContent(endpoint, systemPrompt, contents, cleanFallbackConfig);
      }

      if (!res.ok) {
        // Automatic failover on 429, 503, 404, or 5xx
        continue;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts
        .filter(p => !p.thought)
        .map(p => p.text || '')
        .join('')
        .trim();

      if (text) {
        return { text, provider: 'gemini', model };
      }
    } catch (_) {
      // Timeout or network error -> try secondary Gemini model, then Groq
    }
  }

  return null;
}

/**
 * Automatic Burst Failover — GroqCloud (llama-3.3-70b-versatile -> llama-3.1-8b-instant)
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
            temperature: 0.8,
            max_tokens: 700,
            top_p: 0.95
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
        return { text, provider: 'groq', model };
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
    return res.status(405).json({ error: 'Method Not Allowed', provider: 'local-fallback', fallback: true });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (_) { body = {}; }
    }

    const userMessage = String(body?.message || '').trim().slice(0, 600);
    if (!userMessage) {
      return res.status(400).json({ error: 'Empty message', provider: 'local-fallback', fallback: true });
    }

    const history = sanitizeHistory(body?.history);
    const mergedRates = mergeLiveRates(body?.livePricing);
    const systemPrompt = buildConciergeSystemPrompt(mergedRates, body?.activeCurrency);

    const geminiKey = (
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
      ''
    ).trim();
    const groqKey = (process.env.GROQ_API_KEY || '').trim();

    // 1. Primary Brain: Google Gemini (gemini-2.5-flash -> gemini-3.5-flash-lite)
    if (geminiKey) {
      const geminiOut = await callGeminiWaterfall(geminiKey, systemPrompt, history, userMessage);
      if (geminiOut && geminiOut.text) {
        const cta = inferRelevantAction(userMessage, geminiOut.text);
        return res.status(200).json({
          success: true,
          provider: 'gemini',
          model: geminiOut.model,
          reply: geminiOut.text,
          actionLabel: cta.actionLabel,
          actionUrl: cta.actionUrl,
          isSmallTalk: Boolean(cta.isSmallTalk)
        });
      }
    }

    // 2. Automatic Burst Failover: GroqCloud (llama-3.3-70b-versatile)
    if (groqKey) {
      const groqOut = await callGroqWaterfall(groqKey, systemPrompt, history, userMessage);
      if (groqOut && groqOut.text) {
        const cta = inferRelevantAction(userMessage, groqOut.text);
        return res.status(200).json({
          success: true,
          provider: 'groq',
          model: groqOut.model,
          reply: groqOut.text,
          actionLabel: cta.actionLabel,
          actionUrl: cta.actionUrl,
          isSmallTalk: Boolean(cta.isSmallTalk)
        });
      }
    }

    // 3. Offline / Unconfigured Fallback Signal
    return res.status(200).json({ provider: 'local-fallback', fallback: true });
  } catch (err) {
    console.error('[/api/dinu-chat] Unexpected error:', err);
    return res.status(200).json({ provider: 'local-fallback', fallback: true });
  }
}
