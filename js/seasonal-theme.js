/**
 * Star Plus Travel & Tourism LLC — Unified Automated Festival Theme & Brand Logo Overlay Engine
 *
 * Manages all configured UAE, Sri Lankan & Global Holidays with one synchronized schedule engine:
 *   1. New Year             (Cross-Year Gregorian: Dec 31 – Jan 5)
 *   2. Valentine's Day      (Gregorian: Feb 10 – Feb 16)
 *   3. Sinhala & Tamil NY   (Gregorian: Apr 12 – Apr 16 — Aluth Avurudu)
 *   4. Vesak Poya           (Dynamic Lunar Full-Moon Window — Sri Lanka Vesak Festival of Lights)
 *   5. Ramadan              (Dynamic Islamic Hijri Month 9: Ramadan 1 – 30)
 *   6. Eid (Fitr & Adha)    (Dynamic Islamic Hijri: Shawwal 1–4 & Dhu al-Hijjah 9–13)
 *   7. Halloween            (Cross-Month Gregorian: Oct 20 – Nov 2)
 *   8. Diwali               (Dynamic Lunar Kartika Amavasya 5-Day Window)
 *   9. UAE National Day     (Cross-Month Gregorian: Nov 30 – Dec 4 — Eid Al Etihad)
 *  10. Christmas            (Gregorian: Dec 15 – Dec 30)
 *
 * Features:
 * - Synchronized Bespoke SVG Brand Logo Overlays (#starplus-logo-wrapper, viewBox 0 0 438 227)
 * - Clean cross-year boundary date evaluation (e.g. Dec 20 – Jan 5, Dec 31 – Jan 5, Nov 30 – Dec 4)
 * - Dynamic Hijri (Intl islamic-umalqura + astronomical fallback) & Lunar festival lookup tables
 * - Instant URL preview parameter: ?previewFestival=christmas, ?previewFestival=halloween,
 *   ?previewFestival=newyear, ?previewFestival=uae-national-day, ?previewFestival=ramadan,
 *   ?previewFestival=eid, ?previewFestival=diwali, ?previewFestival=vesak, ?previewFestival=avurudu,
 *   ?previewFestival=valentine, ?previewFestival=off, or ?date=YYYY-MM-DD
 */

(function () {
  'use strict';

  // =========================================================================
  // 1. Dynamic Islamic Hijri & Lunar Calendar Calculation Engine
  // =========================================================================

  function getHijriDate(date) {
    try {
      if (typeof Intl !== 'undefined' && Intl.DateTimeFormat) {
        const formatter = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
          day: 'numeric',
          month: 'numeric',
          year: 'numeric'
        });
        const parts = formatter.formatToParts(date);
        let hDay = null, hMonth = null, hYear = null;
        for (const p of parts) {
          if (p.type === 'day') hDay = parseInt(p.value, 10);
          if (p.type === 'month') hMonth = parseInt(p.value, 10);
          if (p.type === 'year') hYear = parseInt(p.value, 10);
        }
        if (hDay && hMonth && hYear) {
          return { hDay, hMonth, hYear, source: 'intl' };
        }
      }
    } catch (_) {
      // Fall through to astronomical calculation
    }
    return getHijriDateAstronomical(date);
  }

  function getHijriDateAstronomical(date) {
    const day = date.getDate();
    const month = date.getMonth();
    const year = date.getFullYear();

    let m = month + 1;
    let y = year;
    if (m < 3) {
      y -= 1;
      m += 12;
    }

    const a = Math.floor(y / 100);
    let b = 2 - a + Math.floor(a / 4);
    if (y < 1583) b = 0;
    if (y === 1582) {
      if (m > 10) b = -10;
      if (m === 10) {
        b = 0;
        if (day > 4) b = -10;
      }
    }

    const jd = Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524;
    let bjd = jd - 1948440 + 10632;
    const n = Math.floor((bjd - 1) / 10631);
    bjd = bjd - 10631 * n + 354;
    const j = (Math.floor((10985 - bjd) / 5316)) * (Math.floor((50 * bjd) / 17719)) + (Math.floor(bjd / 5670)) * (Math.floor((43 * bjd) / 15238));
    bjd = bjd - (Math.floor((30 - j) / 15)) * (Math.floor((17719 * j) / 50)) - (Math.floor(j / 16)) * (Math.floor((15238 * j) / 43)) + 29;
    const hMonth = Math.floor((24 * bjd) / 709);
    const hDay = bjd - Math.floor((709 * hMonth) / 24);
    const hYear = 30 * n + j - 30;

    return {
      hDay: Math.floor(hDay),
      hMonth: Math.floor(hMonth),
      hYear: Math.floor(hYear),
      source: 'astronomical'
    };
  }

  // Exact yearly lunar windows (5-day celebration span around exact astronomical full/new moon)
  const VESAK_YEARLY_RANGES = {
    2025: { startMonth: 5, startDay: 10, endMonth: 5, endDay: 14 },
    2026: { startMonth: 4, startDay: 29, endMonth: 5, endDay: 3 },
    2027: { startMonth: 5, startDay: 18, endMonth: 5, endDay: 22 },
    2028: { startMonth: 5, startDay: 6, endMonth: 5, endDay: 10 },
    2029: { startMonth: 5, startDay: 25, endMonth: 5, endDay: 29 },
    2030: { startMonth: 5, startDay: 14, endMonth: 5, endDay: 18 },
    2031: { startMonth: 5, startDay: 4, endMonth: 5, endDay: 8 },
    2032: { startMonth: 5, startDay: 22, endMonth: 5, endDay: 26 }
  };

  const DIWALI_YEARLY_RANGES = {
    2025: { startMonth: 10, startDay: 18, endMonth: 10, endDay: 23 },
    2026: { startMonth: 11, startDay: 6, endMonth: 11, endDay: 11 },
    2027: { startMonth: 10, startDay: 27, endMonth: 10, endDay: 31 },
    2028: { startMonth: 11, startDay: 15, endMonth: 11, endDay: 19 },
    2029: { startMonth: 11, startDay: 3, endMonth: 11, endDay: 7 },
    2030: { startMonth: 10, startDay: 24, endMonth: 10, endDay: 28 },
    2031: { startMonth: 11, startDay: 12, endMonth: 11, endDay: 16 },
    2032: { startMonth: 10, startDay: 31, endMonth: 11, endDay: 4 }
  };

  // =========================================================================
  // 2. Festival Schedule Definitions
  // =========================================================================

  const HOLIDAYS = {
    NEW_YEAR: {
      id: 'newyear',
      name: 'New Year Celebrations',
      type: 'fixed',
      scheduleType: 'exact_date_and_range',
      exactDates: [{ month: 12, day: 31 }, { month: 1, day: 1 }],
      dateRange: { startMonth: 12, startDay: 31, endMonth: 1, endDay: 5 },
      badge: '✨ Happy New Year!',
      bannerText: 'Celebrate the New Year with unpublished airline rates & premium holiday packages!',
      accentClass: 'season-newyear',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    },

    VALENTINE: {
      id: 'valentine',
      name: "Valentine's Day",
      type: 'fixed',
      scheduleType: 'exact_date_and_range',
      exactDates: [{ month: 2, day: 14 }],
      dateRange: { startMonth: 2, startDay: 10, endMonth: 2, endDay: 16 },
      badge: "🌹 Valentine's Romantic Escapes",
      bannerText: 'Romantic Couples Retreats: Maldives Overwater Pool Villas, Swiss Alps & Beach Getaways.',
      accentClass: 'season-valentine',
      particleType: 'hearts',
      ctaUrl: '#packages'
    },

    AVURUDU: {
      id: 'avurudu',
      name: 'Sinhala & Tamil New Year',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 4, startDay: 12, endMonth: 4, endDay: 16 },
      badge: '☀️ Suba Aluth Avuruddak Wewa!',
      bannerText: 'Celebrate Sinhala & Tamil New Year with special Sri Lanka flights & highland holiday circuits!',
      accentClass: 'season-avurudu',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    },

    VESAK: {
      id: 'vesak',
      name: 'Vesak Festival of Lights',
      type: 'lunar',
      scheduleType: 'yearly_range',
      yearlyRanges: VESAK_YEARLY_RANGES,
      dateRange: { startMonth: 5, startDay: 1, endMonth: 5, endDay: 5 },
      badge: '🪷 Peaceful Vesak Blessings',
      bannerText: 'Serene Sri Lanka heritage journeys & cultural triangle escapes during Vesak season.',
      accentClass: 'season-vesak',
      particleType: 'lanterns_and_crescents',
      ctaUrl: '#packages'
    },

    RAMADAN: {
      id: 'ramadan',
      name: 'Ramadan Kareem',
      type: 'islamic',
      scheduleType: 'festival_month',
      hijriFestivalMonth: 9,
      badge: '🌙 Ramadan Kareem',
      bannerText: 'Experience the blessings of Ramadan with VIP Umrah packages & serene spiritual journeys.',
      accentClass: 'season-ramadan',
      particleType: 'lanterns_and_crescents',
      ctaUrl: '#packages'
    },

    EID: {
      id: 'eid',
      name: 'Eid Celebrations (Eid Mubarak)',
      type: 'islamic',
      scheduleType: 'exact_dates',
      hijriExactRanges: [
        { month: 10, startDay: 1, endDay: 4, name: 'Eid al-Fitr' },
        { month: 12, startDay: 9, endDay: 13, name: 'Eid al-Adha' }
      ],
      badge: '✨ Eid Mubarak!',
      bannerText: 'Eid Mubarak! Celebrate with exclusive holiday travel packages, luxury beach stays & family escapes.',
      accentClass: 'season-eid',
      particleType: 'eid_crescents',
      ctaUrl: '#packages'
    },

    HALLOWEEN: {
      id: 'halloween',
      name: 'Halloween Spooky Season',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 10, startDay: 20, endMonth: 11, endDay: 2 },
      badge: '🎃 Happy Halloween Deals',
      bannerText: 'Special Halloween travel discounts: explore mystery castle tours & Autumn holiday packages!',
      accentClass: 'season-halloween',
      particleType: 'halloween',
      ctaUrl: '#packages'
    },

    DIWALI: {
      id: 'diwali',
      name: 'Diwali Festival of Lights',
      type: 'lunar',
      scheduleType: 'yearly_range',
      yearlyRanges: DIWALI_YEARLY_RANGES,
      dateRange: { startMonth: 11, startDay: 5, endMonth: 11, endDay: 9 },
      badge: '🪔 Happy Diwali!',
      bannerText: 'Celebrate the Festival of Lights with luxury family getaways, Dubai yachts & golden visa deals!',
      accentClass: 'season-diwali',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    },

    UAE_NATIONAL_DAY: {
      id: 'uae-national-day',
      name: 'UAE National Day (Eid Al Etihad)',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 11, startDay: 30, endMonth: 12, endDay: 4 },
      badge: '🇦🇪 Happy UAE National Day • Eid Al Etihad',
      bannerText: 'Celebrate UAE National Day with long-weekend escapes to Georgia, Baku, Sri Lanka & Maldives!',
      accentClass: 'season-uae-national-day',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    },

    CHRISTMAS: {
      id: 'christmas',
      name: 'Christmas & Winter Holiday',
      type: 'fixed',
      scheduleType: 'date_range',
      exactDates: [{ month: 12, day: 24 }, { month: 12, day: 25 }, { month: 12, day: 26 }],
      dateRange: { startMonth: 12, startDay: 15, endMonth: 12, endDay: 30 },
      badge: '🎄 Merry Christmas & Winter Deals',
      bannerText: 'Celebrate Christmas with magical winter wonderland & snow ski packages to Georgia & Baku!',
      accentClass: 'season-christmas',
      particleType: 'snow',
      ctaUrl: '#packages'
    }
  };

  const PRIORITY_ORDER = [
    'EID',
    'UAE_NATIONAL_DAY',
    'NEW_YEAR',
    'CHRISTMAS',
    'DIWALI',
    'HALLOWEEN',
    'VESAK',
    'AVURUDU',
    'VALENTINE',
    'RAMADAN'
  ];

  // Friendly URL preview aliases (?previewFestival=...)
  const PREVIEW_ALIASES = {
    'christmas': 'CHRISTMAS',
    'xmas': 'CHRISTMAS',
    'halloween': 'HALLOWEEN',
    'spooky': 'HALLOWEEN',
    'newyear': 'NEW_YEAR',
    'new-year': 'NEW_YEAR',
    'new_year': 'NEW_YEAR',
    'ny': 'NEW_YEAR',
    'uae-national-day': 'UAE_NATIONAL_DAY',
    'uae_national_day': 'UAE_NATIONAL_DAY',
    'uaenationalday': 'UAE_NATIONAL_DAY',
    'national-day': 'UAE_NATIONAL_DAY',
    'nationalday': 'UAE_NATIONAL_DAY',
    'eid-al-etihad': 'UAE_NATIONAL_DAY',
    'uae': 'UAE_NATIONAL_DAY',
    'ramadan': 'RAMADAN',
    'ramazan': 'RAMADAN',
    'eid': 'EID',
    'eid-al-fitr': 'EID',
    'eid-al-adha': 'EID',
    'eid-mubarak': 'EID',
    'eidmubarak': 'EID',
    'diwali': 'DIWALI',
    'deepavali': 'DIWALI',
    'vesak': 'VESAK',
    'wesak': 'VESAK',
    'vesak-poya': 'VESAK',
    'avurudu': 'AVURUDU',
    'aluth-avurudu': 'AVURUDU',
    'sinhala-tamil-new-year': 'AVURUDU',
    'sinhala-new-year': 'AVURUDU',
    'valentine': 'VALENTINE',
    'valentines': 'VALENTINE',
    'valentines-day': 'VALENTINE',
    'valentine-day': 'VALENTINE'
  };

  /**
   * Evaluates whether (month, day) falls inside { startMonth, startDay, endMonth, endDay },
   * cleanly handling multi-month and cross-year boundaries (e.g. Dec 20 – Jan 5 or Nov 30 – Dec 4).
   */
  function isWithinMonthDayRange(month, day, range) {
    if (!range) return false;
    const mmdd = month * 100 + day;
    const startMD = range.startMonth * 100 + range.startDay;
    const endMD = range.endMonth * 100 + range.endDay;
    if (startMD <= endMD) {
      return mmdd >= startMD && mmdd <= endMD;
    }
    // Cross-year boundary (e.g. Dec 31 [1231] -> Jan 5 [105], or Dec 20 [1220] -> Jan 5 [105])
    return mmdd >= startMD || mmdd <= endMD;
  }

  function isHolidayScheduleActive(holiday, date, hijri) {
    if (!holiday || !date) return false;

    const year = date.getFullYear();
    const m = date.getMonth() + 1;
    const d = date.getDate();

    const isGregorianMonthMatch = Boolean(holiday.festivalMonth && m === holiday.festivalMonth);
    const isHijriMonthMatch = Boolean(hijri && holiday.hijriFestivalMonth && hijri.hMonth === holiday.hijriFestivalMonth);
    const isFestivalMonthMatch = isGregorianMonthMatch || isHijriMonthMatch;

    const isExactDateMatch = Boolean(
      holiday.exactDates && holiday.exactDates.some(ed => ed.month === m && ed.day === d)
    );

    const activeRange = (holiday.yearlyRanges && holiday.yearlyRanges[year]) || holiday.dateRange;
    const isDateRangeMatch = isWithinMonthDayRange(m, d, activeRange);

    let isHijriExactMatch = false;
    if (hijri && holiday.hijriExactRanges) {
      isHijriExactMatch = holiday.hijriExactRanges.some(r =>
        hijri.hMonth === r.month && hijri.hDay >= r.startDay && hijri.hDay <= r.endDay
      );
    }

    const isExactOrRangeMatch = isExactDateMatch || isDateRangeMatch || isHijriExactMatch;

    switch (holiday.scheduleType) {
      case 'festival_month':
        return isFestivalMonthMatch;
      case 'exact_dates':
      case 'exact_date':
        return isExactDateMatch || isHijriExactMatch;
      case 'yearly_range':
      case 'date_range':
        return isDateRangeMatch || isHijriExactMatch;
      case 'exact_date_and_range':
        return isExactOrRangeMatch;
      case 'exact_date_or_month':
      case 'exact_or_month':
      default:
        return isExactOrRangeMatch || isFestivalMonthMatch;
    }
  }

  /**
   * Parses ?date=YYYY-MM-DD in local calendar time (avoiding UTC midnight day-shift bugs)
   */
  function parseDateInput(dateStr) {
    if (!dateStr) return null;
    const isoMatch = String(dateStr).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoMatch) {
      const y = parseInt(isoMatch[1], 10);
      const m = parseInt(isoMatch[2], 10) - 1;
      const d = parseInt(isoMatch[3], 10);
      const localDate = new Date(y, m, d, 12, 0, 0);
      if (!isNaN(localDate.getTime())) return localDate;
    }
    const parsed = new Date(dateStr);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  function getEffectiveDate() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const dateParam = urlParams.get('date');
      const parsed = parseDateInput(dateParam);
      if (parsed) return parsed;
    } catch (_) {}
    return new Date();
  }

  function resolveHolidayByQueryKey(rawKey) {
    if (!rawKey) return undefined;
    const norm = String(rawKey).toLowerCase().trim();
    if (norm === 'off' || norm === 'none' || norm === 'default' || norm === 'false' || norm === 'clean') {
      return null;
    }
    const aliasKey = PREVIEW_ALIASES[norm];
    if (aliasKey && HOLIDAYS[aliasKey]) {
      return HOLIDAYS[aliasKey];
    }
    for (const key of Object.keys(HOLIDAYS)) {
      if (HOLIDAYS[key].id === norm || key.toLowerCase() === norm) {
        return HOLIDAYS[key];
      }
    }
    return undefined;
  }

  function detectActiveHoliday() {
    try {
      const urlParams = new URLSearchParams(window.location.search);
      const override =
        urlParams.get('previewFestival') ||
        urlParams.get('previewfestival') ||
        urlParams.get('festival') ||
        urlParams.get('season') ||
        urlParams.get('holiday');

      if (window.testHalloween === true) {
        return HOLIDAYS.HALLOWEEN;
      }

      if (override) {
        const resolved = resolveHolidayByQueryKey(override);
        if (resolved !== undefined) {
          return resolved;
        }
      }
    } catch (_) {}

    const today = getEffectiveDate();
    const hijri = getHijriDate(today);

    for (const key of PRIORITY_ORDER) {
      const holiday = HOLIDAYS[key];
      if (isHolidayScheduleActive(holiday, today, hijri)) {
        return holiday;
      }
    }

    return null;
  }

  // =========================================================================
  // 3. Synchronized Bespoke SVG Brand Logo Overlays (viewBox="0 0 438 227")
  // =========================================================================
  // Mapped 1:1 against official Star Plus Travel logo (438x227):
  //   - Top-left curve of orange "S" sits at x=12..67, y=81 (open sky above: x=0..180, y=0..78)
  //   - Orange airplane sits at x=221..296, y=7..85 (open sky beside plane: x=306..432, y=4..82)
  //   - "Star Plus" & "TRAVEL AND TOURISM LLC" occupy y=88..225 and remain 100% unobstructed.

  const LOGO_FESTIVAL_SVGS = {
    // 1. Christmas: Tilted red-and-white Santa hat with fluffy pom-pom perched on top-left curve of "S"
    'christmas': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="spXmasRed" x1="12" y1="22" x2="64" y2="82" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF4D4D"/>
            <stop offset="55%" stop-color="#DC2626"/>
            <stop offset="100%" stop-color="#991B1B"/>
          </linearGradient>
          <linearGradient id="spXmasFur" x1="8" y1="70" x2="70" y2="92" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="100%" stop-color="#E2E8F0"/>
          </linearGradient>
          <filter id="spLogoSoftShadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.38"/>
          </filter>
        </defs>
        <g filter="url(#spLogoSoftShadow)">
          <!-- Plush Crimson Velvet Santa Cone Draped Left -->
          <path d="M15 79 C17 50, 27 25, 42 26 C53 27, 61 52, 65 76 Z" fill="url(#spXmasRed)"/>
          <path d="M39 26 C24 25, 10 38, 5 57 C11 58, 18 51, 27 46" fill="#B91C1C"/>
          <path d="M42 26 C27 24, 12 35, 6 56 C14 55, 22 44, 34 39 Z" fill="url(#spXmasRed)"/>
          <!-- Soft Velvet Highlight -->
          <path d="M25 69 C28 50, 35 35, 43 33" stroke="#FCA5A5" stroke-width="2.2" stroke-linecap="round" opacity="0.55"/>
          <!-- Fluffy White Fleece Brim Hugging Top Curve of Orange 'S' -->
          <path d="M10 83 C18 72, 47 69, 68 77 C73 79, 72 87, 66 87 C47 80, 22 82, 14 90 C9 93, 6 88, 10 83 Z" fill="url(#spXmasFur)" stroke="#CBD5E1" stroke-width="1"/>
          <!-- Fluffy Pom-Pom -->
          <circle cx="5.5" cy="59" r="9.5" fill="url(#spXmasFur)" stroke="#CBD5E1" stroke-width="1"/>
          <circle cx="3" cy="56.5" r="3" fill="#FFFFFF" opacity="0.9"/>
        </g>
        <!-- Subtle Festive Winter Sparkles -->
        <path class="sp-svg-twinkle" d="M102 30 L104 37 L111 39 L104 41 L102 48 L100 41 L93 39 L100 37 Z" fill="#FBBF24"/>
        <path class="sp-svg-twinkle-delayed" d="M332 22 L333.6 27.4 L339 29 L333.6 30.6 L332 36 L330.4 30.6 L325 29 L330.4 27.4 Z" fill="#BAE6FD"/>
      </svg>`,

    // 2. Halloween: Sleek miniature glowing jack-o'-lantern on top-left of "S" + subtle spooky bat accents
    'halloween': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="spPumpBody" cx="38%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#FDBA74"/>
            <stop offset="48%" stop-color="#F97316"/>
            <stop offset="100%" stop-color="#C2410C"/>
          </radialGradient>
          <radialGradient id="spPumpGlow" cx="50%" cy="55%" r="55%">
            <stop offset="0%" stop-color="#FEF9C3"/>
            <stop offset="70%" stop-color="#FACC15"/>
            <stop offset="100%" stop-color="#EA580C"/>
          </radialGradient>
          <filter id="spHalShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.4" flood-color="#090D16" flood-opacity="0.45"/>
          </filter>
        </defs>
        <!-- Jack-o'-Lantern Perched on Top-Left of 'S' -->
        <g filter="url(#spHalShadow)" transform="rotate(-7 39 60)">
          <!-- Curly Stem -->
          <path d="M37 39 C37 30, 43 26, 48 29 C45 31, 42 34, 42 39 Z" fill="#15803D" stroke="#14532D" stroke-width="0.8"/>
          <!-- Outer Pumpkin Ribs -->
          <ellipse cx="26" cy="59" rx="11.5" ry="18.5" fill="url(#spPumpBody)" stroke="#9A3412" stroke-width="0.9"/>
          <ellipse cx="52" cy="59" rx="11.5" ry="18.5" fill="url(#spPumpBody)" stroke="#9A3412" stroke-width="0.9"/>
          <ellipse cx="39" cy="59.5" rx="13.5" ry="19.5" fill="url(#spPumpBody)" stroke="#9A3412" stroke-width="0.9"/>
          <!-- Glowing Carved Eyes & Grin -->
          <polygon class="sp-svg-twinkle" points="28,55 33,47 36,56" fill="url(#spPumpGlow)"/>
          <polygon class="sp-svg-twinkle" points="42,56 45,47 50,55" fill="url(#spPumpGlow)"/>
          <polygon points="39,56 36.8,60 41.2,60" fill="url(#spPumpGlow)"/>
          <path d="M27 64 L31 67 L34.5 64.5 L39 68 L43.5 64.5 L47 67 L51 64 C48 72, 30 72, 27 64 Z" fill="url(#spPumpGlow)"/>
        </g>
        <!-- Subtle Spooky Miniature Bats Above 'tar' -->
        <path class="sp-svg-twinkle" d="M98 37 C94 31, 86 31, 82 36 C86 35, 90 37, 92 41 C95 39, 97 39, 98 41 C99 39, 101 39, 104 41 C106 37, 110 35, 114 36 C110 31, 102 31, 98 37 Z" fill="#1E1B4B" stroke="#F97316" stroke-width="1"/>
        <path class="sp-svg-twinkle-delayed" d="M140 22 C137 18, 131 18, 128 22 C131 21, 134 22.5, 135.5 25.5 C137.5 24, 139 24, 140 25.5 C141 24, 142.5 24, 144.5 25.5 C146 22.5, 149 21, 152 22 C149 18, 143 18, 140 22 Z" fill="#1E1B4B" stroke="#FB923C" stroke-width="0.9"/>
      </svg>`,

    // 3. New Year: Miniature golden fireworks sparkles bursting near the orange airplane
    'newyear': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="spNyBurst" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFFBEB"/>
            <stop offset="45%" stop-color="#FDE047"/>
            <stop offset="100%" stop-color="#D97706"/>
          </radialGradient>
          <filter id="spNyGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1" stdDeviation="2" flood-color="#F59E0B" flood-opacity="0.55"/>
          </filter>
        </defs>
        <!-- Primary Golden Firework Starburst Beside Airplane Nose -->
        <g class="sp-svg-twinkle" filter="url(#spNyGlow)" transform="translate(346 36)">
          <circle cx="0" cy="0" r="3.5" fill="#FFFBEB"/>
          <g stroke="url(#spNyBurst)" stroke-width="2.3" stroke-linecap="round">
            <line x1="0" y1="-7" x2="0" y2="-22"/>
            <line x1="0" y1="7" x2="0" y2="22"/>
            <line x1="-7" y1="0" x2="-22" y2="0"/>
            <line x1="7" y1="0" x2="22" y2="0"/>
            <line x1="-5" y1="-5" x2="-16" y2="-16"/>
            <line x1="5" y1="-5" x2="16" y2="-16"/>
            <line x1="-5" y1="5" x2="-16" y2="16"/>
            <line x1="5" y1="5" x2="16" y2="16"/>
          </g>
          <g fill="#FEF08A">
            <circle cx="0" cy="-25" r="1.8"/><circle cx="0" cy="25" r="1.8"/>
            <circle cx="-25" cy="0" r="1.8"/><circle cx="25" cy="0" r="1.8"/>
            <circle cx="-18" cy="-18" r="1.5"/><circle cx="18" cy="-18" r="1.5"/>
            <circle cx="-18" cy="18" r="1.5"/><circle cx="18" cy="18" r="1.5"/>
          </g>
        </g>
        <!-- Secondary Champagne Firework Sparkle -->
        <g class="sp-svg-twinkle-delayed" filter="url(#spNyGlow)" transform="translate(396 54)">
          <path d="M0 -14 L3 -3 L14 0 L3 3 L0 14 L-3 3 L-14 0 L-3 -3 Z" fill="url(#spNyBurst)"/>
          <circle cx="-10" cy="-10" r="1.6" fill="#38BDF8"/>
          <circle cx="10" cy="-10" r="1.6" fill="#F472B6"/>
          <circle cx="10" cy="10" r="1.6" fill="#FDE047"/>
          <circle cx="-10" cy="10" r="1.6" fill="#FDE047"/>
        </g>
        <!-- Accent Sparkle Near Upper Wing -->
        <path class="sp-svg-twinkle-delayed" d="M312 10 L314 16 L320 18 L314 20 L312 26 L310 20 L304 18 L310 16 Z" fill="#FBBF24"/>
      </svg>`,

    // 4. UAE National Day: Tasteful miniature UAE flag silk ribbon & golden crescent accent beside airplane
    'uae-national-day': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <filter id="spUaeShadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.38"/>
          </filter>
          <clipPath id="spUaeWaveClip">
            <path d="M316 24 C342 15, 376 33, 408 22 L408 62 C376 73, 342 55, 316 64 Z"/>
          </clipPath>
        </defs>
        <g filter="url(#spUaeShadow)">
          <!-- Flowing Silk UAE Flag Ribbon -->
          <g clip-path="url(#spUaeWaveClip)">
            <path d="M316 14 L412 14 L412 37 L316 37 Z" fill="#009739"/>
            <path d="M316 37 L412 37 L412 51 L316 51 Z" fill="#FFFFFF"/>
            <path d="M316 51 L412 51 L412 76 L316 76 Z" fill="#111827"/>
            <rect x="316" y="12" width="23" height="64" fill="#EF3340"/>
          </g>
          <!-- Fine Luxury Gold Trim Outline -->
          <path d="M316 24 C342 15, 376 33, 408 22 L408 62 C376 73, 342 55, 316 64 Z" stroke="#D4AF37" stroke-width="1.4" fill="none"/>
          <!-- Golden Flagpole Finial & Crescent Accent -->
          <line x1="315.5" y1="18" x2="315.5" y2="72" stroke="#D4AF37" stroke-width="2.4" stroke-linecap="round"/>
          <circle cx="315.5" cy="16" r="3" fill="#FBBF24"/>
          <path class="sp-svg-twinkle" d="M418 16 L419.6 20.4 L424 22 L419.6 23.6 L418 28 L416.4 23.6 L412 22 L416.4 20.4 Z" fill="#FBBF24"/>
        </g>
      </svg>`,

    // 5. Ramadan: Golden crescent moon and hanging miniature Fanoos lantern beside airplane
    'ramadan': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="spRamGold" x1="316" y1="12" x2="404" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="50%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#B45309"/>
          </linearGradient>
          <filter id="spRamGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.36"/>
          </filter>
        </defs>
        <g filter="url(#spRamGlow)">
          <!-- Golden Crescent Moon -->
          <path d="M348 19 C331 19, 319 32, 319 48 C319 64, 332 76, 349 75 C338 71, 331 61, 331 48 C331 35, 338 24, 348 19 Z" fill="url(#spRamGold)"/>
          <path class="sp-svg-twinkle" d="M352 38 L354 43 L359 45 L354 47 L352 52 L350 47 L345 45 L350 43 Z" fill="#FDE047"/>
          <!-- Hanging Miniature Fanoos Lantern -->
          <g class="sp-svg-sway">
            <line x1="386" y1="8" x2="386" y2="25" stroke="#F59E0B" stroke-width="1.6" stroke-linecap="round"/>
            <circle cx="386" cy="27" r="2.5" stroke="#F59E0B" stroke-width="1.4" fill="none"/>
            <path d="M379 34 C379 30, 393 30, 393 34 L396 38 L376 38 Z" fill="url(#spRamGold)"/>
            <polygon points="376,38 396,38 399,51 393,65 379,65 373,51" fill="#78350F" stroke="url(#spRamGold)" stroke-width="1.6"/>
            <polygon class="sp-svg-twinkle" points="380,41 392,41 394,51 390,62 382,62 378,51" fill="#FEF08A"/>
            <line x1="386" y1="38" x2="386" y2="65" stroke="#B45309" stroke-width="1.2"/>
            <path d="M378 65 L394 65 L391 70 L381 70 Z" fill="url(#spRamGold)"/>
            <circle cx="386" cy="73" r="1.8" fill="#FBBF24"/>
          </g>
        </g>
      </svg>`,

    // 6. Eid (Eid al-Fitr / Eid al-Adha): Emerald & gold radiant crescent moon, 8-point star, and festive lantern beside airplane
    'eid': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="spEidGold" x1="315" y1="12" x2="408" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FEF08A"/>
            <stop offset="55%" stop-color="#F59E0B"/>
            <stop offset="100%" stop-color="#B45309"/>
          </linearGradient>
          <filter id="spEidGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.38"/>
          </filter>
        </defs>
        <g filter="url(#spEidGlow)">
          <!-- Radiant Gold Crescent & Emerald 8-Point Islamic Star -->
          <path d="M348 18 C331 18, 318 31, 318 47 C318 63, 331 76, 349 74 C337 70, 330 60, 330 47 C330 34, 337 23, 348 18 Z" fill="url(#spEidGold)"/>
          <polygon class="sp-svg-twinkle" points="352,33 354.5,40 361.5,40 356,44.5 358,51.5 352,47.5 346,51.5 348,44.5 342.5,40 349.5,40" fill="#10B981" stroke="#FEF08A" stroke-width="0.9"/>
          <!-- Hanging Emerald & Gold Eid Lantern -->
          <g class="sp-svg-sway">
            <line x1="388" y1="8" x2="388" y2="24" stroke="#F59E0B" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M381 32 C381 27, 395 27, 395 32 L398 37 L378 37 Z" fill="url(#spEidGold)"/>
            <polygon points="378,37 398,37 401,50 395,64 381,64 375,50" fill="#065F46" stroke="url(#spEidGold)" stroke-width="1.6"/>
            <polygon class="sp-svg-twinkle-delayed" points="382,40 394,40 396,50 392,61 384,61 380,50" fill="#A7F3D0"/>
            <circle cx="388" cy="50" r="3.5" fill="#FDE047"/>
            <path d="M380 64 L396 64 L393 69 L383 69 Z" fill="url(#spEidGold)"/>
          </g>
          <path class="sp-svg-twinkle-delayed" d="M412 20 L413.5 24.5 L418 26 L413.5 27.5 L412 32 L410.5 27.5 L406 26 L410.5 24.5 Z" fill="#34D399"/>
        </g>
      </svg>`,

    // 7. Diwali: Glowing miniature ornate Diya oil lamp & golden rangoli sparkles beside airplane
    'diwali': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="spDiyaBowl" x1="322" y1="48" x2="390" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#F59E0B"/>
            <stop offset="50%" stop-color="#D97706"/>
            <stop offset="100%" stop-color="#9A3412"/>
          </linearGradient>
          <filter id="spDiwaliGlow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.38"/>
          </filter>
        </defs>
        <g filter="url(#spDiwaliGlow)">
          <!-- Radiant Teardrop Diya Flame -->
          <path class="sp-svg-twinkle" d="M379 18 C387 28, 390 40, 379 49 C368 40, 371 28, 379 18 Z" fill="#F97316"/>
          <path class="sp-svg-twinkle" d="M379 24 C384 31, 386 39, 379 47 C372 39, 374 31, 379 24 Z" fill="#FACC15"/>
          <path d="M379 31 C382 35, 383 40, 379 45 C375 40, 376 35, 379 31 Z" fill="#FFFBEB"/>
          <!-- Ornate Sculpted Diya Bowl -->
          <path d="M324 51 C338 47, 366 47, 388 49 C383 66, 368 75, 353 75 C337 75, 327 65, 324 51 Z" fill="url(#spDiyaBowl)" stroke="#FDE047" stroke-width="1.3"/>
          <path d="M329 56 C344 59, 366 59, 381 55" stroke="#FEF08A" stroke-width="1.4" stroke-dasharray="3 2.5" stroke-linecap="round"/>
          <!-- Festive Sparkles -->
          <path class="sp-svg-twinkle-delayed" d="M336 22 L338 28 L344 30 L338 32 L336 38 L334 32 L328 30 L334 28 Z" fill="#FDE047"/>
          <path class="sp-svg-twinkle" d="M406 34 L407.5 38.5 L412 40 L407.5 41.5 L406 46 L404.5 41.5 L400 40 L404.5 38.5 Z" fill="#FB923C"/>
        </g>
      </svg>`,

    // 8. Vesak: Miniature glowing Sri Lankan octagonal Vesak lantern (Vesak Kuduwa) & lotus accent beside airplane
    'vesak': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="spVesakCore" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stop-color="#FFFBEB"/>
            <stop offset="55%" stop-color="#FDE047"/>
            <stop offset="100%" stop-color="#F472B6"/>
          </radialGradient>
          <filter id="spVesakShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.35"/>
          </filter>
        </defs>
        <g filter="url(#spVesakShadow)">
          <!-- Suspended Sri Lankan Vesak Kuduwa Lantern -->
          <g class="sp-svg-sway">
            <line x1="352" y1="6" x2="352" y2="17" stroke="#F59E0B" stroke-width="1.6"/>
            <polygon points="352,17 372,27 377,39 372,51 352,61 332,51 327,39 332,27" fill="url(#spVesakCore)" stroke="#F59E0B" stroke-width="1.5"/>
            <polygon points="352,17 362,27 365,39 362,51 352,61 342,51 339,39 342,27" fill="none" stroke="#BE185D" stroke-width="1" opacity="0.65"/>
            <line x1="327" y1="39" x2="377" y2="39" stroke="#F59E0B" stroke-width="1.1"/>
            <!-- Streaming Lotus-Pink & Gold Frills -->
            <path d="M337 55 C335 64, 336 71, 334 77" stroke="#F472B6" stroke-width="1.8" stroke-linecap="round"/>
            <path d="M352 61 C352 68, 352 74, 352 80" stroke="#FBBF24" stroke-width="2" stroke-linecap="round"/>
            <path d="M367 55 C369 64, 368 71, 370 77" stroke="#F472B6" stroke-width="1.8" stroke-linecap="round"/>
          </g>
          <!-- Miniature Blooming Sacred Lotus Accent -->
          <g transform="translate(402 54)">
            <path d="M0 -13 C4 -6, 4 1, 0 5 C-4 1, -4 -6, 0 -13 Z" fill="#F472B6" stroke="#FCE7F3" stroke-width="0.7"/>
            <path d="M0 5 C-3 -3, -10 -7, -12 -2 C-11 4, -5 6, 0 5 Z" fill="#EC4899"/>
            <path d="M0 5 C3 -3, 10 -7, 12 -2 C11 4, 5 6, 0 5 Z" fill="#EC4899"/>
            <ellipse cx="0" cy="6" rx="9" ry="2.2" fill="#FBBF24"/>
          </g>
        </g>
      </svg>`,

    // 9. Sinhala & Tamil New Year (Avurudu): Traditional radiant golden Surya sun motif beside airplane
    'avurudu': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="spSuryaSun" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#FFFBEB"/>
            <stop offset="50%" stop-color="#FBBF24"/>
            <stop offset="100%" stop-color="#EA580C"/>
          </radialGradient>
          <filter id="spSuryaShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="1.5" stdDeviation="2" flood-color="#0F172A" flood-opacity="0.35"/>
          </filter>
        </defs>
        <g filter="url(#spSuryaShadow)" transform="translate(356 43)">
          <!-- 12 Alternating Golden & Saffron Flame Sun Rays -->
          <g class="sp-svg-twinkle">
            <polygon points="0,-31 3.5,-17 -3.5,-17" fill="#EA580C"/>
            <polygon points="0,31 3.5,17 -3.5,17" fill="#EA580C"/>
            <polygon points="-31,0 -17,3.5 -17,-3.5" fill="#EA580C"/>
            <polygon points="31,0 17,3.5 17,-3.5" fill="#EA580C"/>
            <polygon points="-22,-22 -10,-14 -14,-10" fill="#F59E0B"/>
            <polygon points="22,-22 14,-10 10,-14" fill="#F59E0B"/>
            <polygon points="-22,22 -14,10 -10,14" fill="#F59E0B"/>
            <polygon points="22,22 10,14 14,10" fill="#F59E0B"/>
            <polygon points="-11,-27 -5,-16 -10,-15" fill="#FACC15"/>
            <polygon points="11,-27 10,-15 5,-16" fill="#FACC15"/>
            <polygon points="-11,27 -10,15 -5,16" fill="#FACC15"/>
            <polygon points="11,27 5,16 10,15" fill="#FACC15"/>
          </g>
          <!-- Traditional Concentric Surya Medallion -->
          <circle cx="0" cy="0" r="15.5" fill="url(#spSuryaSun)" stroke="#FEF08A" stroke-width="1.5"/>
          <circle cx="0" cy="0" r="10.5" fill="none" stroke="#9A3412" stroke-width="1.1" stroke-dasharray="2.5 2"/>
          <circle cx="0" cy="0" r="4.5" fill="#FFFBEB"/>
        </g>
      </svg>`,

    // 10. Valentine's Day: Sleek faceted ruby-rose twin hearts & gold sparkle above top-left of "S"
    'valentine': `
      <svg class="sp-logo-festival-svg" viewBox="0 0 438 227" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <linearGradient id="spValRuby" x1="18" y1="32" x2="62" y2="76" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FB7185"/>
            <stop offset="50%" stop-color="#E11D48"/>
            <stop offset="100%" stop-color="#9F1239"/>
          </linearGradient>
          <filter id="spValShadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.2" flood-color="#0F172A" flood-opacity="0.35"/>
          </filter>
        </defs>
        <g filter="url(#spValShadow)">
          <!-- Primary Tilted Ruby Heart Perched Gently Above 'S' -->
          <g transform="translate(38 56) rotate(-14)">
            <path d="M0 17 C-3 14, -20 3, -20 -8 C-20 -16, -13 -21, -6 -21 C-2 -21, 0 -18, 0 -15 C0 -18, 2 -21, 6 -21 C13 -21, 20 -16, 20 -8 C20 3, 3 14, 0 17 Z" fill="url(#spValRuby)" stroke="#FDA4AF" stroke-width="1.2"/>
            <path d="M-13 -11 C-13 -15, -9 -17, -6 -16" stroke="#FFE4E6" stroke-width="2" stroke-linecap="round" opacity="0.8"/>
          </g>
          <!-- Companion Rose-Gold Heart & Sparkle -->
          <g class="sp-svg-twinkle" transform="translate(75 33) rotate(12) scale(0.58)">
            <path d="M0 16 C-3 13, -19 3, -19 -8 C-19 -15, -12 -20, -6 -20 C-2 -20, 0 -17, 0 -14 C0 -17, 2 -20, 6 -20 C12 -20, 19 -15, 19 -8 C19 3, 3 13, 0 16 Z" fill="#F43F5E" stroke="#FDE047" stroke-width="1.6"/>
          </g>
          <path class="sp-svg-twinkle-delayed" d="M98 44 L99.5 48.5 L104 50 L99.5 51.5 L98 56 L96.5 51.5 L92 50 L96.5 48.5 Z" fill="#FBBF24"/>
        </g>
      </svg>`
  };

  /**
   * Ensures #brandHeaderLogo is cleanly wrapped in #starplus-logo-wrapper without shifting navbar layout,
   * and synchronizes the active festival SVG overlay (or removes it completely when no festival is active).
   */
  function ensureLogoWrapper() {
    let wrapper = document.getElementById('starplus-logo-wrapper');
    if (wrapper) return wrapper;

    const logoImg =
      document.getElementById('brandHeaderLogo') ||
      document.querySelector('header .header-brand-wrap img, header .logo img, nav img[alt*="Star Plus"]');
    if (!logoImg || !logoImg.parentElement) return null;

    const parent = logoImg.parentElement;
    if (parent.tagName === 'DIV') {
      parent.id = 'starplus-logo-wrapper';
      parent.style.position = 'relative';
      parent.style.display = 'inline-flex';
      parent.style.alignItems = 'center';
      return parent;
    }

    wrapper = document.createElement('div');
    wrapper.id = 'starplus-logo-wrapper';
    wrapper.style.cssText = 'position:relative;display:inline-flex;align-items:center;height:100%;width:auto;';
    parent.insertBefore(wrapper, logoImg);
    wrapper.appendChild(logoImg);
    return wrapper;
  }

  function syncSeasonalLogoOverlay(holiday) {
    const existingOverlays = document.querySelectorAll('#starplus-logo-festival-overlay, .sp-logo-festival-overlay');

    if (!holiday || !LOGO_FESTIVAL_SVGS[holiday.id]) {
      existingOverlays.forEach(el => el.remove());
      return;
    }

    const wrapper = ensureLogoWrapper();
    if (!wrapper) return;

    let overlay = document.getElementById('starplus-logo-festival-overlay');
    if (overlay && overlay.getAttribute('data-festival') === holiday.id && overlay.parentElement === wrapper) {
      return;
    }

    existingOverlays.forEach(el => el.remove());

    overlay = document.createElement('div');
    overlay.id = 'starplus-logo-festival-overlay';
    overlay.className = 'sp-logo-festival-overlay';
    overlay.setAttribute('data-festival', holiday.id);
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:15;overflow:visible;';
    overlay.innerHTML = LOGO_FESTIVAL_SVGS[holiday.id].trim();
    wrapper.appendChild(overlay);
  }

  // =========================================================================
  // 4. 60 FPS Particle Canvas Engine
  // =========================================================================

  let canvas = null;
  let ctx = null;
  let animId = null;
  let particles = [];
  let isRunning = false;
  let width = typeof window !== 'undefined' ? window.innerWidth : 1280;
  let height = typeof window !== 'undefined' ? window.innerHeight : 720;
  let onVisibilityChange = null;

  function initParticleEngine(holiday) {
    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) return;

    const userPref = localStorage.getItem('starplus_holiday_fx');
    if (userPref === 'disabled') return;

    cleanupParticleEngine();

    if (holiday && holiday.id === 'halloween') {
      let container = document.getElementById('halloween-particles');
      if (container) container.remove();
      container = document.createElement('div');
      container.id = 'halloween-particles';
      container.setAttribute('aria-hidden', 'true');
      container.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 40;
        overflow: hidden;
      `;
      document.body.appendChild(container);

      const icons = ['🎃', '🦇', '✨', '👻'];
      const count = window.innerWidth < 768 ? 12 : 22;

      for (let i = 0; i < count; i++) {
        const el = document.createElement('span');
        el.innerText = icons[Math.floor(Math.random() * icons.length)];
        el.style.cssText = `
          position: absolute;
          bottom: -40px;
          left: ${Math.random() * 100}vw;
          font-size: ${Math.random() * 12 + 14}px;
          opacity: ${Math.random() * 0.25 + 0.3};
          animation: floatUpSpooky ${Math.random() * 7 + 7}s linear infinite;
          animation-delay: -${Math.random() * 10}s;
          filter: drop-shadow(0 0 6px rgba(249, 115, 22, 0.4));
          pointer-events: none;
          user-select: none;
        `;
        container.appendChild(el);
      }
      return;
    }

    canvas = document.createElement('canvas');
    canvas.id = 'holidayThemeCanvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '35';
    canvas.style.opacity = '0.92';
    canvas.style.transition = 'opacity 0.6s ease';

    document.body.appendChild(canvas);
    ctx = canvas.getContext('2d');

    resizeCanvas();
    window.addEventListener('resize', onResize, { passive: true });

    createParticles(holiday);
    startAnimation(holiday);

    if (onVisibilityChange) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      onVisibilityChange = null;
    }
    onVisibilityChange = () => {
      if (document.hidden) {
        stopAnimation();
      } else {
        startAnimation(holiday);
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  function onResize() {
    if (!canvas) return;
    resizeCanvas();
  }

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createParticles(holiday) {
    particles = [];
    const count = width < 768 ? 24 : 38;
    for (let i = 0; i < count; i++) {
      particles.push(spawnParticle(holiday.particleType, true));
    }
  }

  function spawnParticle(type, randomY = false) {
    const isDark = document.documentElement.classList.contains('dark');
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -30,
      radius: Math.random() * 2.5 + 1.2,
      speedY: Math.random() * 1.1 + 0.5,
      speedX: (Math.random() - 0.5) * 0.7,
      driftAngle: Math.random() * Math.PI * 2,
      driftSpeed: Math.random() * 0.025 + 0.01,
      opacity: Math.random() * 0.5 + 0.35,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.02,
      size: Math.random() * 10 + 8,
      type: type,
      variant: Math.floor(Math.random() * 3),
      isDark: isDark
    };
  }

  function drawSnow(p, isDark) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? `rgba(255, 255, 255, ${p.opacity})` : `rgba(140, 175, 215, ${p.opacity * 0.85})`;
    ctx.shadowBlur = isDark ? 4 : 0;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function drawHeart(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    const s = p.size * 0.45;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.3);
    ctx.bezierCurveTo(-s, -s * 0.7, -s * 1.3, s * 0.4, 0, s * 1.2);
    ctx.bezierCurveTo(s * 1.3, s * 0.4, s, -s * 0.7, 0, s * 0.3);
    ctx.fillStyle = isDark ? `rgba(244, 114, 182, ${p.opacity * 0.8})` : `rgba(225, 29, 72, ${p.opacity * 0.7})`;
    ctx.shadowBlur = isDark ? 6 : 0;
    ctx.shadowColor = 'rgba(244, 114, 182, 0.4)';
    ctx.fill();
    ctx.restore();
  }

  function drawFireworksSparkle(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    const rad = p.radius * (1.2 + 0.4 * Math.sin(p.driftAngle));

    ctx.beginPath();
    ctx.moveTo(0, -rad * 2.4);
    ctx.lineTo(rad * 0.5, -rad * 0.5);
    ctx.lineTo(rad * 2.4, 0);
    ctx.lineTo(rad * 0.5, rad * 0.5);
    ctx.lineTo(0, rad * 2.4);
    ctx.lineTo(-rad * 0.5, rad * 0.5);
    ctx.lineTo(-rad * 2.4, 0);
    ctx.lineTo(-rad * 0.5, -rad * 0.5);
    ctx.closePath();

    ctx.fillStyle = isDark ? `rgba(251, 191, 36, ${p.opacity})` : `rgba(217, 119, 6, ${p.opacity * 0.85})`;
    ctx.shadowBlur = isDark ? 8 : 0;
    ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
    ctx.fill();
    ctx.restore();
  }

  function drawLanternAndCrescent(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation * 0.3);

    if (p.variant === 0) {
      const rad = p.size * 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0.5 * Math.PI, 1.5 * Math.PI, true);
      ctx.bezierCurveTo(rad * 0.3, -rad * 0.8, rad * 0.3, rad * 0.8, 0, rad);
      ctx.fillStyle = isDark ? `rgba(251, 191, 36, ${p.opacity * 0.85})` : `rgba(217, 119, 6, ${p.opacity * 0.8})`;
      ctx.shadowBlur = isDark ? 8 : 0;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.5)';
      ctx.fill();
    } else {
      const w = p.size * 0.4;
      const h = p.size * 0.7;

      ctx.beginPath();
      ctx.moveTo(0, -h * 0.5);
      ctx.lineTo(w * 0.5, -h * 0.2);
      ctx.lineTo(w * 0.35, h * 0.3);
      ctx.lineTo(0, h * 0.5);
      ctx.lineTo(-w * 0.35, h * 0.3);
      ctx.lineTo(-w * 0.5, -h * 0.2);
      ctx.closePath();

      ctx.fillStyle = isDark ? `rgba(245, 158, 11, ${p.opacity * 0.8})` : `rgba(180, 83, 9, ${p.opacity * 0.75})`;
      ctx.shadowBlur = isDark ? 10 : 0;
      ctx.shadowColor = 'rgba(245, 158, 11, 0.7)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, -h * 0.55, w * 0.15, 0, Math.PI * 2);
      ctx.strokeStyle = isDark ? `rgba(254, 240, 138, ${p.opacity})` : `rgba(217, 119, 6, ${p.opacity})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawEidCrescent(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation * 0.4);

    if (p.variant === 0) {
      const rad = p.size * 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0.4 * Math.PI, 1.6 * Math.PI, true);
      ctx.bezierCurveTo(rad * 0.35, -rad * 0.8, rad * 0.35, rad * 0.8, 0, rad);
      ctx.fillStyle = isDark ? `rgba(251, 191, 36, ${p.opacity * 0.9})` : `rgba(217, 119, 6, ${p.opacity * 0.85})`;
      ctx.shadowBlur = isDark ? 8 : 0;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
      ctx.fill();
    } else if (p.variant === 1) {
      const rad = p.size * 0.35;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const r = (i % 2 === 0) ? rad : rad * 0.45;
        const angle = (i * Math.PI) / 4;
        const x = r * Math.cos(angle);
        const y = r * Math.sin(angle);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = isDark ? `rgba(52, 211, 153, ${p.opacity * 0.85})` : `rgba(5, 150, 105, ${p.opacity * 0.8})`;
      ctx.shadowBlur = isDark ? 6 : 0;
      ctx.shadowColor = 'rgba(52, 211, 153, 0.5)';
      ctx.fill();
    } else {
      const rad = p.radius * (1 + 0.3 * Math.sin(p.driftAngle));
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? `rgba(254, 240, 138, ${p.opacity})` : `rgba(245, 158, 11, ${p.opacity * 0.85})`;
      ctx.fill();
    }

    ctx.restore();
  }

  function updateParticles(holiday) {
    const isDark = document.documentElement.classList.contains('dark');
    ctx.clearRect(0, 0, width, height);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.driftAngle += p.driftSpeed;
      p.x += p.speedX + Math.sin(p.driftAngle) * 0.6;
      p.y += p.speedY;
      p.rotation += p.rotSpeed;

      if (holiday.particleType === 'snow') {
        drawSnow(p, isDark);
      } else if (holiday.particleType === 'hearts') {
        drawHeart(p, isDark);
      } else if (holiday.particleType === 'fireworks_sparkles') {
        drawFireworksSparkle(p, isDark);
      } else if (holiday.particleType === 'lanterns_and_crescents') {
        drawLanternAndCrescent(p, isDark);
      } else if (holiday.particleType === 'eid_crescents') {
        drawEidCrescent(p, isDark);
      }

      if (p.y > height + 35 || p.x < -35 || p.x > width + 35) {
        particles[i] = spawnParticle(holiday.particleType, false);
      }
    }
  }

  function startAnimation(holiday) {
    if (isRunning) return;
    isRunning = true;

    function render() {
      if (!isRunning) return;
      updateParticles(holiday);
      animId = requestAnimationFrame(render);
    }
    animId = requestAnimationFrame(render);
  }

  function stopAnimation() {
    isRunning = false;
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  function cleanupParticleEngine() {
    stopAnimation();

    const canvases = document.querySelectorAll('#holidayThemeCanvas, #seasonalThemeCanvas, canvas[data-holiday]');
    canvases.forEach(el => {
      try {
        el.style.display = 'none';
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
        if (el.parentNode) el.parentNode.removeChild(el);
      } catch (_) {}
    });

    if (canvas && canvas.parentNode) {
      try { canvas.parentNode.removeChild(canvas); } catch (_) {}
    }

    const hp = document.getElementById('halloween-particles');
    if (hp && hp.parentNode) {
      try { hp.parentNode.removeChild(hp); } catch (_) {}
    }

    canvas = null;
    ctx = null;
    particles = [];

    window.removeEventListener('resize', onResize);
    if (onVisibilityChange) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      onVisibilityChange = null;
    }
  }

  // =========================================================================
  // 5. UI Accent, Synchronized Logo Overlay & Banner Management
  // =========================================================================

  const ALL_SEASON_CLASSES = [
    'season-active',
    'season-newyear',
    'season-valentine',
    'season-avurudu',
    'season-vesak',
    'season-ramadan',
    'season-eid',
    'season-halloween',
    'season-diwali',
    'season-uae-national-day',
    'season-christmas'
  ];

  function applyHolidayUI(holiday) {
    document.documentElement.classList.remove(...ALL_SEASON_CLASSES);
    if (document.body) {
      document.body.classList.remove(...ALL_SEASON_CLASSES);
    }

    // Outside festival windows: cleanly strip particles, banner & logo overlay
    if (!holiday) {
      cleanupParticleEngine();
      syncSeasonalLogoOverlay(null);
      const existingBanner = document.getElementById('holidayBannerTrack');
      if (existingBanner) existingBanner.remove();

      if (window.StarPlusSeason) {
        window.StarPlusSeason.isActive = false;
        window.StarPlusSeason.currentHoliday = null;
      }
      return;
    }

    if (window.StarPlusSeason) {
      window.StarPlusSeason.isActive = true;
      window.StarPlusSeason.currentHoliday = holiday.id;
    }

    document.documentElement.classList.add('season-active', holiday.accentClass);
    if (document.body) {
      document.body.classList.add(holiday.accentClass);
    }

    // Synchronize the Star Plus Travel navbar logo SVG decoration
    syncSeasonalLogoOverlay(holiday);

    // Initialize matching ambient particle effects
    initParticleEngine(holiday);

    // Inject optional holiday banner if dedicated host bar exists
    injectHolidayBanner(holiday);
  }

  function injectHolidayBanner(holiday) {
    const topBar = document.querySelector('.bg-gradient-to-r.from-slate-900');
    if (!topBar) return;

    let banner = document.getElementById('holidayBannerTrack');
    if (!banner) {
      banner = document.createElement('div');
      banner.id = 'holidayBannerTrack';
      banner.className = 'w-full py-1 px-4 bg-gradient-to-r from-amber-500/20 via-amber-500/30 to-amber-500/20 dark:from-amber-400/10 dark:via-amber-400/20 dark:to-amber-400/10 border-b border-amber-500/30 text-slate-900 dark:text-amber-200 text-[11px] sm:text-xs font-semibold flex items-center justify-between transition-colors shadow-inner';
      topBar.parentNode.insertBefore(banner, topBar.nextSibling);
    }

    const isFxEnabled = localStorage.getItem('starplus_holiday_fx') !== 'disabled';

    banner.innerHTML = `
      <div class="max-w-7xl mx-auto w-full flex flex-col sm:flex-row items-center justify-between gap-1.5 py-0.5">
        <div class="flex items-center space-x-2 text-center sm:text-left">
          <span class="px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-extrabold text-[10px] uppercase tracking-wider shadow-sm shrink-0 animate-pulse">
            ${holiday.badge}
          </span>
          <span class="text-slate-800 dark:text-slate-200 font-medium">
            ${holiday.bannerText}
          </span>
        </div>
        <div class="flex items-center space-x-3 text-[11px] shrink-0">
          <a href="${holiday.ctaUrl}" class="font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center space-x-1">
            <span>Explore Holiday Deals</span>
            <i class="fa-solid fa-arrow-right text-[9px]"></i>
          </a>
          <span class="text-slate-400 dark:text-slate-600">|</span>
          <button type="button" onclick="window.StarPlusSeason.toggleEffects()" class="text-[10px] text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center space-x-1" title="Toggle holiday animation effects">
            <i class="fa-solid ${isFxEnabled ? 'fa-wand-magic-sparkles text-amber-500' : 'fa-power-off'}"></i>
            <span>${isFxEnabled ? 'Holiday Effects: On' : 'Holiday Effects: Off'}</span>
          </button>
        </div>
      </div>
    `;
  }

  // =========================================================================
  // 6. Global Public API & Diagnostic Testing Suite
  // =========================================================================

  window.StarPlusSeason = {
    HOLIDAYS: HOLIDAYS,
    LOGO_FESTIVAL_SVGS: LOGO_FESTIVAL_SVGS,
    isActive: false,
    currentHoliday: null,
    getHijriDate: getHijriDate,
    getActiveHoliday: detectActiveHoliday,
    isWithinMonthDayRange: isWithinMonthDayRange,
    isFestivalActive: function () {
      return detectActiveHoliday() !== null;
    },
    isNewYearMorningWindow: function (targetDate) {
      if (window.StarPlusNewYearLoader && typeof window.StarPlusNewYearLoader.checkCondition === 'function') {
        return window.StarPlusNewYearLoader.checkCondition(targetDate);
      }
      const d = targetDate || new Date();
      if (d.getMonth() !== 0 || d.getDate() !== 1) return false;
      const h = d.getHours(), m = d.getMinutes(), s = d.getSeconds(), ms = d.getMilliseconds();
      if (h < 0 || h > 12) return false;
      if (h === 12 && (m > 0 || s > 0 || ms > 0)) return false;
      return true;
    },
    testNewYearLoader: function (enable) {
      if (window.StarPlusNewYearLoader && typeof window.StarPlusNewYearLoader.preview === 'function') {
        if (enable !== false) window.StarPlusNewYearLoader.preview();
      }
    },
    isHolidayScheduleActive: isHolidayScheduleActive,
    getHolidaySchedule: function () {
      return PRIORITY_ORDER.map(k => {
        const h = HOLIDAYS[k];
        return {
          id: h.id,
          name: h.name,
          scheduleType: h.scheduleType,
          exactDates: h.exactDates || null,
          dateRange: h.dateRange || null,
          yearlyRanges: h.yearlyRanges || null,
          hijriFestivalMonth: h.hijriFestivalMonth || null,
          hijriExactRanges: h.hijriExactRanges || null,
          hasLogoOverlay: Boolean(LOGO_FESTIVAL_SVGS[h.id])
        };
      });
    },
    testDate: function (dateStr) {
      const d = parseDateInput(dateStr);
      if (!d) return { error: 'Invalid date string. Format: YYYY-MM-DD' };
      const h = getHijriDate(d);
      for (const key of PRIORITY_ORDER) {
        const holiday = HOLIDAYS[key];
        if (isHolidayScheduleActive(holiday, d, h)) {
          return {
            active: true,
            holiday: holiday.id,
            name: holiday.name,
            scheduleType: holiday.scheduleType,
            hasLogoOverlay: Boolean(LOGO_FESTIVAL_SVGS[holiday.id]),
            hijri: h
          };
        }
      }
      return {
        active: false,
        holiday: null,
        message: 'Standard default theme (clean original logo outside festival windows)',
        hijri: h
      };
    },
    previewFestival: function (festivalId) {
      const resolved = resolveHolidayByQueryKey(festivalId);
      if (resolved !== undefined) {
        applyHolidayUI(resolved);
        return resolved ? resolved.id : 'off';
      }
      return null;
    },
    refresh: function () {
      const active = detectActiveHoliday();
      applyHolidayUI(active);
    },
    setHolidayOverride: function (key) {
      const resolved = resolveHolidayByQueryKey(key);
      if (resolved !== undefined) {
        applyHolidayUI(resolved);
      }
    },
    toggleEffects: function () {
      const current = localStorage.getItem('starplus_holiday_fx');
      const active = detectActiveHoliday();
      if (current === 'disabled') {
        localStorage.setItem('starplus_holiday_fx', 'enabled');
        if (active) initParticleEngine(active);
      } else {
        localStorage.setItem('starplus_holiday_fx', 'disabled');
        cleanupParticleEngine();
      }
      if (active) injectHolidayBanner(active);
    }
  };

  // =========================================================================
  // 7. Auto-Initialization
  // =========================================================================

  function bootSeasonalEngine() {
    const active = detectActiveHoliday();
    applyHolidayUI(active);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootSeasonalEngine);
  } else {
    bootSeasonalEngine();
  }
})();
