/**
 * Star Plus Travel & Tourism LLC - 5-Holiday Automatic Seasonal Theme Manager
 * 
 * Exclusively manages the 5 specified major holidays:
 * 1. New Year (Fixed Gregorian: Dec 31 - Jan 5)
 * 2. Valentine's Day (Fixed Gregorian: Feb 10 - Feb 16)
 * 3. Ramadan (Dynamic Islamic Hijri Month 9: Ramadan 1 - 30)
 * 4. Eid (Dynamic Islamic Hijri: Eid al-Fitr [Shawwal 1-4] & Eid al-Adha [Dhu al-Hijjah 9-13])
 * 5. Christmas (Fixed Gregorian: Dec 15 - Dec 28)
 * 
 * Features:
 * - Dynamic Hijri calendar calculation engine (Intl API with astronomical Umm al-Qura fallback)
 * - 60 FPS lightweight canvas particle engine for bespoke effects:
 *   * Snow for Christmas
 *   * Hearts/Rose Petals for Valentine's Day
 *   * Fireworks/Sparkles for New Year
 *   * Golden Lanterns & Crescents for Ramadan
 *   * Festive Emerald & Gold Radiant Crescents for Eid
 * - Auto-activation during holiday windows and zero-touch safe reversion to standard theme
 * - 100% Light Mode & Dark Mode compatibility
 * - URL testing hooks: ?season=ramadan, ?season=eid, ?season=christmas, ?season=newyear, ?season=valentine, ?season=off, ?date=YYYY-MM-DD
 */

(function() {
  'use strict';

  // =========================================================================
  // 1. Dynamic Islamic Calendar Calculation Engine
  // =========================================================================

  /**
   * Converts a Gregorian Date into Islamic Hijri (Day, Month, Year).
   * Primary: Native browser ECMA-402 Intl.DateTimeFormat (islamic-umalqura).
   * Fallback: Astronomical Julian Day Islamic algorithm (offline/all environments).
   */
  function getHijriDate(date) {
    // 1. Try Native Intl API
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
    } catch (e) {
      // Fall through to astronomical calculation
    }

    // 2. Astronomical Kuwaiti / Umm al-Qura Algorithm Fallback
    return getHijriDateAstronomical(date);
  }

  function getHijriDateAstronomical(date) {
    const day = date.getDate();
    const month = date.getMonth(); // 0-11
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

  // =========================================================================
  // 2. Holiday Configurations & Date/Month Matching Rules
  // =========================================================================

  /**
   * Defines the 5 official holiday celebrations with explicit schedule parameters:
   * - scheduleType:
   *     'festival_month'           -> active for the specific festival month (e.g. Ramadan Hijri month 9)
   *     'exact_dates'              -> active on specific festival calendar date(s) (e.g. Eid)
   *     'exact_date_and_range'     -> active on exact festival day + concentrated holiday window (e.g. Valentine, New Year)
   *     'exact_date_or_month'      -> active on exact dates OR throughout the specific festival month (e.g. Christmas in Dec)
   * - exactDates: array of { month, day }
   * - dateRange: { startMonth, startDay, endMonth, endDay }
   * - festivalMonth: Gregorian calendar month (1-12)
   * - hijriFestivalMonth: Hijri calendar month (1-12)
   * - hijriExactRanges: array of { month, startDay, endDay, name }
   */
  const HOLIDAYS = {
    // 1. New Year (Exact Festival Dates: Dec 31 & Jan 1, with celebration window Dec 31 - Jan 5)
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

    // 2. Valentine's Day (Exact Festival Date: Feb 14, with celebration window Feb 10 - Feb 16)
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

    // 3. Ramadan (Specific Festival Month: Islamic Hijri Month 9: Ramadan 1 - 30)
    RAMADAN: {
      id: 'ramadan',
      name: 'Ramadan Kareem',
      type: 'islamic',
      scheduleType: 'festival_month',
      hijriFestivalMonth: 9, // Full Month 9 of the Islamic calendar
      badge: '🌙 Ramadan Kareem',
      bannerText: 'Experience the blessings of Ramadan with VIP Umrah packages & serene spiritual journeys.',
      accentClass: 'season-ramadan',
      particleType: 'lanterns_and_crescents',
      ctaUrl: '#packages'
    },

    // 4. Eid (Exact Festival Dates: Eid al-Fitr [Shawwal 1-4] & Eid al-Adha [Dhu al-Hijjah 9-13])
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

    // 5. Christmas (Specific Festival Month: December / Month 12, with exact dates Dec 24-26 and window Dec 15-28)
    CHRISTMAS: {
      id: 'christmas',
      name: 'Christmas & Winter Holiday',
      type: 'fixed',
      scheduleType: 'exact_date_or_month',
      festivalMonth: 12, // Specific Festival Month: December
      exactDates: [{ month: 12, day: 24 }, { month: 12, day: 25 }, { month: 12, day: 26 }],
      dateRange: { startMonth: 12, startDay: 15, endMonth: 12, endDay: 28 },
      badge: '🎄 Merry Christmas & Winter Deals',
      bannerText: 'Celebrate Christmas with magical winter wonderland & snow ski packages to Georgia & Baku!',
      accentClass: 'season-christmas',
      particleType: 'snow',
      ctaUrl: '#packages'
    },

    // 6. Halloween (Active Dates: October 20 through November 2)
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

    // 7. UAE National Day / Eid Al Etihad (Active Dates: December 1 through December 3)
    UAE_NATIONAL_DAY: {
      id: 'uae-national-day',
      name: 'UAE National Day (Eid Al Etihad)',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 12, startDay: 1, endMonth: 12, endDay: 3 },
      badge: '🇦🇪 Happy UAE National Day',
      bannerText: 'Celebrate UAE National Day with long-weekend escapes to Georgia, Baku, Sri Lanka & Maldives!',
      accentClass: 'season-newyear',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    },

    // 8. Sinhala & Tamil New Year / Aluth Avurudu (Active Dates: April 12 through April 16)
    AVURUDU: {
      id: 'avurudu',
      name: 'Sinhala & Tamil New Year',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 4, startDay: 12, endMonth: 4, endDay: 16 },
      badge: '☀️ Happy Sinhala & Tamil New Year',
      bannerText: 'Celebrate Aluth Avurudu with special Sri Lanka flights & private luxury holiday circuits!',
      accentClass: 'season-newyear',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    },

    // 9. Vesak Festival of Lights (Active Dates: May 1 through May 5)
    VESAK: {
      id: 'vesak',
      name: 'Vesak Festival of Lights',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 5, startDay: 1, endMonth: 5, endDay: 5 },
      badge: '🪷 Peaceful Vesak Blessings',
      bannerText: 'Serene Sri Lanka cultural triangle & heritage journeys during Vesak season.',
      accentClass: 'season-ramadan',
      particleType: 'lanterns_and_crescents',
      ctaUrl: '#packages'
    },

    // 10. Diwali Festival of Lights (Active Dates: November 5 through November 10)
    DIWALI: {
      id: 'diwali',
      name: 'Diwali Festival of Lights',
      type: 'fixed',
      scheduleType: 'date_range',
      dateRange: { startMonth: 11, startDay: 5, endMonth: 11, endDay: 10 },
      badge: '🪔 Happy Diwali!',
      bannerText: 'Celebrate the Festival of Lights with luxury family getaways, Dubai yachts & golden visa deals!',
      accentClass: 'season-newyear',
      particleType: 'fireworks_sparkles',
      ctaUrl: '#packages'
    }
  };

  // Friendly URL preview aliases (?previewFestival=<festival-key>)
  const PREVIEW_FESTIVAL_ALIASES = {
    'christmas': 'CHRISTMAS',
    'xmas': 'CHRISTMAS',
    'halloween': 'HALLOWEEN',
    'newyear': 'NEW_YEAR',
    'new-year': 'NEW_YEAR',
    'new_year': 'NEW_YEAR',
    'uae-national-day': 'UAE_NATIONAL_DAY',
    'uae_national_day': 'UAE_NATIONAL_DAY',
    'uaenationalday': 'UAE_NATIONAL_DAY',
    'national-day': 'UAE_NATIONAL_DAY',
    'nationalday': 'UAE_NATIONAL_DAY',
    'uae': 'UAE_NATIONAL_DAY',
    'ramadan': 'RAMADAN',
    'eid': 'EID',
    'eid-al-fitr': 'EID',
    'eid-al-adha': 'EID',
    'diwali': 'DIWALI',
    'deepavali': 'DIWALI',
    'vesak': 'VESAK',
    'wesak': 'VESAK',
    'avurudu': 'AVURUDU',
    'sinhala-tamil-new-year': 'AVURUDU',
    'valentine': 'VALENTINE',
    'valentines': 'VALENTINE',
    'valentines-day': 'VALENTINE'
  };

  /**
   * Universal Date & Month Schedule Evaluator.
   * Evaluates if a given date matches a holiday's schedule:
   * - Checks whether the date matches either the exact festival date OR the specific festival month (depending on holiday).
   */
  function isHolidayScheduleActive(holiday, date, hijri) {
    if (!holiday) return false;

    const m = date.getMonth() + 1; // 1-12
    const d = date.getDate();

    // 1. Specific Festival Month Check (Gregorian or Hijri)
    const isGregorianMonthMatch = Boolean(
      holiday.festivalMonth && m === holiday.festivalMonth
    );
    const isHijriMonthMatch = Boolean(
      hijri && holiday.hijriFestivalMonth && hijri.hMonth === holiday.hijriFestivalMonth
    );
    const isFestivalMonthMatch = isGregorianMonthMatch || isHijriMonthMatch;

    // 2. Exact Festival Date Check (Gregorian)
    const isExactDateMatch = Boolean(
      holiday.exactDates && holiday.exactDates.some(ed => ed.month === m && ed.day === d)
    );

    // 3. Date-Range Check (Gregorian)
    let isDateRangeMatch = false;
    if (holiday.dateRange) {
      const { startMonth, startDay, endMonth, endDay } = holiday.dateRange;
      if (startMonth === endMonth) {
        isDateRangeMatch = (m === startMonth && d >= startDay && d <= endDay);
      } else {
        // Cross-month range (e.g. Dec 31 to Jan 5)
        isDateRangeMatch = (m === startMonth && d >= startDay) ||
                           (m === endMonth && d <= endDay);
      }
    }

    // 4. Exact Festival Dates / Date-Range Check (Hijri)
    let isHijriExactMatch = false;
    if (hijri && holiday.hijriExactRanges) {
      isHijriExactMatch = holiday.hijriExactRanges.some(r => {
        return hijri.hMonth === r.month && hijri.hDay >= r.startDay && hijri.hDay <= r.endDay;
      });
    }

    const isExactOrRangeMatch = isExactDateMatch || isDateRangeMatch || isHijriExactMatch;

    // Evaluate according to the holiday's defined scheduleType:
    switch (holiday.scheduleType) {
      case 'festival_month':
        // Specific festival month (e.g. Ramadan Hijri month 9)
        return isFestivalMonthMatch;

      case 'exact_dates':
      case 'exact_date':
        // Exact festival date(s) only (e.g. Eid al-Fitr & Eid al-Adha)
        return isExactDateMatch || isHijriExactMatch;

      case 'date_range':
        // Specific festival date range
        return isDateRangeMatch || isHijriExactMatch;

      case 'exact_date_and_range':
        // Exact festival date or festival date range (e.g. Valentine Feb 14 / Feb 10-16, New Year Dec 31 - Jan 5)
        return isExactOrRangeMatch;

      case 'exact_date_or_month':
      case 'exact_or_month':
      default:
        // Matches either the exact festival date/range OR the specific festival month (e.g. Christmas)
        return isExactOrRangeMatch || isFestivalMonthMatch;
    }
  }

  // Helper to get effective date (supporting ?date=YYYY-MM-DD for simulator)
  function getEffectiveDate() {
    const urlParams = new URLSearchParams(window.location.search);
    const dateParam = urlParams.get('date');
    if (dateParam) {
      const parsed = new Date(dateParam);
      if (!isNaN(parsed.getTime())) {
        return parsed;
      }
    }
    return new Date();
  }

  // Detects which configured holiday is currently active (reused identically by particles & logo SVG overlay)
  function resolvePreviewOverride(rawValue) {
    if (!rawValue) return undefined;
    const norm = String(rawValue).toLowerCase().trim();
    if (norm === 'off' || norm === 'none' || norm === 'default' || norm === 'false') {
      return null;
    }
    const aliasKey = PREVIEW_FESTIVAL_ALIASES[norm];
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
    const urlParams = new URLSearchParams(window.location.search);
    const override =
      urlParams.get('previewFestival') ||
      urlParams.get('previewfestival') ||
      urlParams.get('festival') ||
      urlParams.get('season') ||
      urlParams.get('holiday');

    // Explicit override for testing
    if (window.testHalloween === true) {
      return HOLIDAYS.HALLOWEEN;
    }

    if (override) {
      const resolved = resolvePreviewOverride(override);
      if (resolved !== undefined) {
        return resolved;
      }
    }

    const today = getEffectiveDate();
    const hijri = getHijriDate(today);

    // Evaluate in priority order (keeping existing December Christmas snow & all existing timelines intact)
    const order = [
      'EID',
      'RAMADAN',
      'UAE_NATIONAL_DAY',
      'HALLOWEEN',
      'DIWALI',
      'NEW_YEAR',
      'CHRISTMAS',
      'VESAK',
      'AVURUDU',
      'VALENTINE'
    ];
    for (const key of order) {
      const holiday = HOLIDAYS[key];
      if (isHolidayScheduleActive(holiday, today, hijri)) {
        return holiday;
      }
    }

    // No holiday active -> standard default theme
    return null;
  }

  // =========================================================================
  // 3. 60 FPS Particle Canvas Engine (5 Custom Holiday Visuals)
  // =========================================================================

  let canvas = null;
  let ctx = null;
  let animId = null;
  let particles = [];
  let isRunning = false;
  let width = window.innerWidth;
  let height = window.innerHeight;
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
      const count = window.innerWidth < 768 ? 12 : 22; // capped at 12 on mobile and 22 on desktop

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

    // Visibility-aware performance preservation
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
    ctx.scale(dpr, dpr);
  }

  function createParticles(holiday) {
    particles = [];
    // Responsive count: fewer on mobile for silky smooth performance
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

  // --- Particle Drawing Routines ---

  // 1. Snow for Christmas
  function drawSnow(p, isDark) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
    ctx.fillStyle = isDark ? `rgba(255, 255, 255, ${p.opacity})` : `rgba(140, 175, 215, ${p.opacity * 0.85})`;
    ctx.shadowBlur = isDark ? 4 : 0;
    ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  // 2. Hearts for Valentine's Day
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

  // 3. Fireworks & Golden Sparkles for New Year
  function drawFireworksSparkle(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    const rad = p.radius * (1.2 + 0.4 * Math.sin(p.driftAngle));
    
    // 4-point star burst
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

  // 4. Golden Lanterns & Crescents for Ramadan
  function drawLanternAndCrescent(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation * 0.3);

    if (p.variant === 0) {
      // Golden Crescent Moon
      const rad = p.size * 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0.5 * Math.PI, 1.5 * Math.PI, true);
      ctx.bezierCurveTo(rad * 0.3, -rad * 0.8, rad * 0.3, rad * 0.8, 0, rad);
      ctx.fillStyle = isDark ? `rgba(251, 191, 36, ${p.opacity * 0.85})` : `rgba(217, 119, 6, ${p.opacity * 0.8})`;
      ctx.shadowBlur = isDark ? 8 : 0;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.5)';
      ctx.fill();
    } else {
      // Illuminated Traditional Fanoos Lantern
      const w = p.size * 0.4;
      const h = p.size * 0.7;
      
      // Lantern body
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

      // Small hanging ring
      ctx.beginPath();
      ctx.arc(0, -h * 0.55, w * 0.15, 0, Math.PI * 2);
      ctx.strokeStyle = isDark ? `rgba(254, 240, 138, ${p.opacity})` : `rgba(217, 119, 6, ${p.opacity})`;
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    ctx.restore();
  }

  // 5. Festive Emerald & Gold Crescents & Stars for Eid
  function drawEidCrescent(p, isDark) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation * 0.4);

    if (p.variant === 0) {
      // Radiant Eid Crescent
      const rad = p.size * 0.55;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0.4 * Math.PI, 1.6 * Math.PI, true);
      ctx.bezierCurveTo(rad * 0.35, -rad * 0.8, rad * 0.35, rad * 0.8, 0, rad);
      ctx.fillStyle = isDark ? `rgba(251, 191, 36, ${p.opacity * 0.9})` : `rgba(217, 119, 6, ${p.opacity * 0.85})`;
      ctx.shadowBlur = isDark ? 8 : 0;
      ctx.shadowColor = 'rgba(251, 191, 36, 0.6)';
      ctx.fill();
    } else if (p.variant === 1) {
      // Emerald & Gold 8-Point Star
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
      // Celebration Gold Sparkle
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

      // Recycle off-screen particle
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

    // 1. Thoroughly remove and clean any active or stale holiday canvases
    const canvases = document.querySelectorAll('#holidayThemeCanvas, #seasonalThemeCanvas, canvas[data-holiday]');
    canvases.forEach(el => {
      try {
        el.style.display = 'none';
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
        if (el.parentNode) el.parentNode.removeChild(el);
      } catch (e) {}
    });

    if (canvas && canvas.parentNode) {
      try {
        canvas.parentNode.removeChild(canvas);
      } catch (e) {}
    }

    const hp = document.getElementById('halloween-particles');
    if (hp && hp.parentNode) {
      try {
        hp.parentNode.removeChild(hp);
      } catch (e) {}
    }

    canvas = null;
    ctx = null;
    particles = [];

    // 2. Remove performance event listeners
    window.removeEventListener('resize', onResize);
    if (onVisibilityChange) {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      onVisibilityChange = null;
    }
  }

  // =========================================================================
  // 4. Synchronized Miniature SVG Brand Logo Accessories (#starplus-logo-stage)
  // =========================================================================

  const LOGO_FESTIVAL_ACCESSORIES = {
    // 1. Christmas: Tilted red-and-white Santa hat (~26px) perched on top-left curve of orange "S"
    'christmas': {
      style: 'top: 5%; left: -6.5%; width: 27%; transform: rotate(-16deg); transform-origin: 65% 85%;',
      svg: `<svg viewBox="0 0 36 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.38));">
        <defs>
          <linearGradient id="spHatRed" x1="6" y1="3" x2="30" y2="26" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FF4D4D"/>
            <stop offset="55%" stop-color="#DC2626"/>
            <stop offset="100%" stop-color="#991B1B"/>
          </linearGradient>
        </defs>
        <path d="M9 24 C10 11, 16 3, 23 4 C28 5, 31 14, 32 23 Z" fill="url(#spHatRed)"/>
        <path d="M22 4 C14 3, 6 9, 4 18 C8 18, 12 13, 18 11 Z" fill="#B91C1C"/>
        <path d="M13 20 C15 12, 18 7, 22 6.5" stroke="#FCA5A5" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>
        <path d="M6.5 24.5 C12 20.5, 25 20, 33.5 23.5 C35.5 24.3, 35 28, 32.5 27.8 C24.5 25, 13.5 25.5, 8.5 28.5 C6 29.5, 4.5 26.5, 6.5 24.5 Z" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.7"/>
        <circle cx="4" cy="19.5" r="4.2" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="0.7"/>
      </svg>`
    },

    // 2. Halloween: Cute miniature glowing jack-o'-lantern (~22px) resting on top-left of "S"
    'halloween': {
      style: 'top: 5%; left: -3%; width: 22.5%; transform: rotate(-8deg);',
      svg: `<svg viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.42));">
        <defs>
          <radialGradient id="spJackBody" cx="38%" cy="35%" r="65%">
            <stop offset="0%" stop-color="#FDBA74"/>
            <stop offset="50%" stop-color="#F97316"/>
            <stop offset="100%" stop-color="#C2410C"/>
          </radialGradient>
        </defs>
        <path d="M14 7 C14 3.5, 17 2, 19.5 3.5 C17.8 4.3, 16.5 5.5, 16.5 7 Z" fill="#15803D"/>
        <ellipse cx="9.5" cy="17" rx="6" ry="9.5" fill="url(#spJackBody)" stroke="#9A3412" stroke-width="0.7"/>
        <ellipse cx="20.5" cy="17" rx="6" ry="9.5" fill="url(#spJackBody)" stroke="#9A3412" stroke-width="0.7"/>
        <ellipse cx="15" cy="17.3" rx="7" ry="10" fill="url(#spJackBody)" stroke="#9A3412" stroke-width="0.7"/>
        <polygon points="9.5,15.5 12,11.5 13.5,16" fill="#FEF08A"/>
        <polygon points="16.5,16 18,11.5 20.5,15.5" fill="#FEF08A"/>
        <path d="M9 19.8 L11.5 21.3 L13.5 20 L15 21.8 L16.5 20 L18.5 21.3 L21 19.8 C19.5 24, 10.5 24, 9 19.8 Z" fill="#FEF08A"/>
      </svg>`
    },

    // 3. New Year: Miniature golden firework sparkles bursting just above and right of the orange airplane
    'newyear': {
      style: 'top: -4%; left: 66%; width: 30%;',
      svg: `<svg viewBox="0 0 38 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1px 2px rgba(245,158,11,0.45));">
        <g transform="translate(15 14)">
          <circle cx="0" cy="0" r="1.8" fill="#FFFBEB"/>
          <g stroke="#FBBF24" stroke-width="1.5" stroke-linecap="round">
            <line x1="0" y1="-3.5" x2="0" y2="-10.5"/>
            <line x1="0" y1="3.5" x2="0" y2="10.5"/>
            <line x1="-3.5" y1="0" x2="-10.5" y2="0"/>
            <line x1="3.5" y1="0" x2="10.5" y2="0"/>
            <line x1="-2.5" y1="-2.5" x2="-7.5" y2="-7.5"/>
            <line x1="2.5" y1="-2.5" x2="7.5" y2="-7.5"/>
            <line x1="-2.5" y1="2.5" x2="-7.5" y2="7.5"/>
            <line x1="2.5" y1="2.5" x2="7.5" y2="7.5"/>
          </g>
          <circle cx="0" cy="-12" r="1" fill="#FEF08A"/>
          <circle cx="12" cy="0" r="1" fill="#FEF08A"/>
          <circle cx="-8.8" cy="-8.8" r="0.9" fill="#38BDF8"/>
          <circle cx="8.8" cy="-8.8" r="0.9" fill="#FDE047"/>
        </g>
        <path d="M31 14 L32.3 18.2 L36.5 19.5 L32.3 20.8 L31 25 L29.7 20.8 L25.5 19.5 L29.7 18.2 Z" fill="#FDE047"/>
      </svg>`
    },

    // 4. UAE National Day: Refined miniature UAE flag silk ribbon tucked at top-left corner of "S"
    'uae-national-day': {
      style: 'top: 7%; left: -4.5%; width: 23.5%; transform: rotate(-10deg);',
      svg: `<svg viewBox="0 0 32 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.38));">
        <defs>
          <clipPath id="spUaeRibbonClip">
            <path d="M4 5 C12 2, 21 8, 29 4.5 L29 18.5 C21 22, 12 16, 4 19 Z"/>
          </clipPath>
        </defs>
        <g clip-path="url(#spUaeRibbonClip)">
          <rect x="4" y="1" width="26" height="7.5" fill="#009739"/>
          <rect x="4" y="8.5" width="26" height="5" fill="#FFFFFF"/>
          <rect x="4" y="13.5" width="26" height="8.5" fill="#111827"/>
          <rect x="4" y="1" width="6.8" height="21" fill="#EF3340"/>
        </g>
        <path d="M4 5 C12 2, 21 8, 29 4.5 L29 18.5 C21 22, 12 16, 4 19 Z" stroke="#D4AF37" stroke-width="0.9"/>
        <line x1="3.8" y1="3" x2="3.8" y2="22" stroke="#D4AF37" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="3.8" cy="2.5" r="1.4" fill="#FBBF24"/>
      </svg>`
    },

    // 5. Ramadan: Golden crescent moon and miniature lantern hanging softly beside the orange airplane
    'ramadan': {
      style: 'top: -2%; left: 68%; width: 28%;',
      svg: `<svg viewBox="0 0 36 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.35));">
        <path d="M15 5 C7.5 5, 2 10.8, 2 18 C2 25.2, 7.8 30, 15.5 29.5 C10.5 27.8, 7.2 23.4, 7.2 18 C7.2 12.6, 10.5 7.5, 15 5 Z" fill="#F59E0B"/>
        <path d="M16.5 13.5 L17.4 15.8 L19.8 16.7 L17.4 17.6 L16.5 20 L15.6 17.6 L13.2 16.7 L15.6 15.8 Z" fill="#FEF08A"/>
        <line x1="28" y1="1" x2="28" y2="8.5" stroke="#D97706" stroke-width="1.1"/>
        <path d="M25 11 C25 9, 31 9, 31 11 L32.5 13 L23.5 13 Z" fill="#F59E0B"/>
        <polygon points="23.5,13 32.5,13 33.8,19 31,25 25,25 22.2,19" fill="#78350F" stroke="#FBBF24" stroke-width="1.1"/>
        <polygon points="25.3,14.5 30.7,14.5 31.6,19 29.8,23.5 26.2,23.5 24.4,19" fill="#FEF08A"/>
      </svg>`
    },

    // 6. Eid (Eid al-Fitr / Eid al-Adha): Gold crescent, emerald star & festive lantern beside airplane
    'eid': {
      style: 'top: -2%; left: 68%; width: 28.5%;',
      svg: `<svg viewBox="0 0 36 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.36));">
        <path d="M15 4.5 C7.5 4.5, 2 10.3, 2 17.5 C2 24.7, 7.8 29.5, 15.5 29 C10.5 27.3, 7.2 22.9, 7.2 17.5 C7.2 12.1, 10.5 7, 15 4.5 Z" fill="#FBBF24"/>
        <polygon points="16.5,11 17.7,14.2 21,14.2 18.3,16.2 19.3,19.4 16.5,17.5 13.7,19.4 14.7,16.2 12,14.2 15.3,14.2" fill="#10B981" stroke="#FEF08A" stroke-width="0.6"/>
        <line x1="28.5" y1="1" x2="28.5" y2="8.5" stroke="#F59E0B" stroke-width="1.1"/>
        <path d="M25.5 11 C25.5 9, 31.5 9, 31.5 11 L33 13 L24 13 Z" fill="#F59E0B"/>
        <polygon points="24,13 33,13 34.2,19 31.5,25 25.5,25 22.8,19" fill="#065F46" stroke="#FBBF24" stroke-width="1.1"/>
        <circle cx="28.5" cy="19" r="2.3" fill="#FEF08A"/>
      </svg>`
    },

    // 7. Valentine's Day: Miniature faceted ruby hearts perched cleanly above top-left of "S"
    'valentine': {
      style: 'top: 4%; left: -3.5%; width: 22.5%; transform: rotate(-10deg);',
      svg: `<svg viewBox="0 0 30 28" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.35));">
        <defs>
          <linearGradient id="spValHeart" x1="3" y1="4" x2="22" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FB7185"/>
            <stop offset="55%" stop-color="#E11D48"/>
            <stop offset="100%" stop-color="#9F1239"/>
          </linearGradient>
        </defs>
        <path d="M12.5 23.5 C10.8 21.8, 2 15.2, 2 9 C2 4.8, 5.4 2, 9.2 2 C11.4 2, 12.5 3.4, 12.5 5 C12.5 3.4, 13.6 2, 15.8 2 C19.6 2, 23 4.8, 23 9 C23 15.2, 14.2 21.8, 12.5 23.5 Z" fill="url(#spValHeart)" stroke="#FDA4AF" stroke-width="0.8"/>
        <path d="M24.5 11.5 C23.7 10.7, 19.5 7.6, 19.5 4.7 C19.5 2.7, 21.1 1.4, 22.9 1.4 C23.9 1.4, 24.5 2.1, 24.5 2.9 C24.5 2.1, 25.1 1.4, 26.1 1.4 C27.9 1.4, 29.5 2.7, 29.5 4.7 C29.5 7.6, 25.3 10.7, 24.5 11.5 Z" fill="#F43F5E" stroke="#FDE047" stroke-width="0.7"/>
      </svg>`
    },

    // 8. Diwali: Glowing miniature ornate Diya oil lamp beside the orange airplane
    'diwali': {
      style: 'top: 0%; left: 68%; width: 26.5%;',
      svg: `<svg viewBox="0 0 34 26" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.36));">
        <path d="M25.5 2 C29 6.5, 30.2 11.8, 25.5 15.5 C20.8 11.8, 22 6.5, 25.5 2 Z" fill="#F97316"/>
        <path d="M25.5 5 C27.6 8, 28.4 11.4, 25.5 14.5 C22.6 11.4, 23.4 8, 25.5 5 Z" fill="#FEF08A"/>
        <path d="M3 16 C9 14.2, 21 14.2, 30 15.2 C27.8 22, 21.5 25, 15.5 25 C9 25, 4.5 21.5, 3 16 Z" fill="#D97706" stroke="#FDE047" stroke-width="1"/>
        <path d="M8 4 L9 7 L12 8 L9 9 L8 12 L7 9 L4 8 L7 7 Z" fill="#FDE047"/>
      </svg>`
    },

    // 9. Vesak: Miniature glowing Sri Lankan octagonal Vesak lantern beside airplane
    'vesak': {
      style: 'top: -2%; left: 69%; width: 25%;',
      svg: `<svg viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.35));">
        <line x1="15" y1="0.5" x2="15" y2="5" stroke="#F59E0B" stroke-width="1.1"/>
        <polygon points="15,5 23.5,9.5 25.5,15 23.5,20.5 15,25 6.5,20.5 4.5,15 6.5,9.5" fill="#FDE047" stroke="#EC4899" stroke-width="1.1"/>
        <line x1="4.5" y1="15" x2="25.5" y2="15" stroke="#F59E0B" stroke-width="0.9"/>
        <line x1="9" y1="22" x2="8" y2="28.5" stroke="#F472B6" stroke-width="1.2" stroke-linecap="round"/>
        <line x1="15" y1="25" x2="15" y2="29.5" stroke="#FBBF24" stroke-width="1.3" stroke-linecap="round"/>
        <line x1="21" y1="22" x2="22" y2="28.5" stroke="#F472B6" stroke-width="1.2" stroke-linecap="round"/>
      </svg>`
    },

    // 10. Sinhala & Tamil New Year (Avurudu): Radiant golden Surya sun motif beside airplane
    'avurudu': {
      style: 'top: -2%; left: 69%; width: 24.5%;',
      svg: `<svg viewBox="0 0 30 30" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="width:100%;height:auto;display:block;overflow:visible;filter:drop-shadow(0 1.5px 2px rgba(15,23,42,0.35));">
        <g transform="translate(15 15)">
          <g stroke="#EA580C" stroke-width="1.6" stroke-linecap="round">
            <line x1="0" y1="-12.5" x2="0" y2="-8.5"/><line x1="0" y1="8.5" x2="0" y2="12.5"/>
            <line x1="-12.5" y1="0" x2="-8.5" y2="0"/><line x1="8.5" y1="0" x2="12.5" y2="0"/>
            <line x1="-8.8" y1="-8.8" x2="-6" y2="-6"/><line x1="8.8" y1="-8.8" x2="6" y2="-6"/>
            <line x1="-8.8" y1="8.8" x2="-6" y2="6"/><line x1="8.8" y1="8.8" x2="6" y2="6"/>
          </g>
          <circle cx="0" cy="0" r="6.8" fill="#FBBF24" stroke="#FEF08A" stroke-width="1"/>
          <circle cx="0" cy="0" r="2.5" fill="#FFFBEB"/>
        </g>
      </svg>`
    }
  };

  function ensureLogoStage() {
    let stage = document.getElementById('starplus-logo-stage');
    if (stage) return stage;

    const logoImg =
      document.getElementById('brandHeaderLogo') ||
      document.querySelector('header .header-brand-wrap img, nav img[alt*="Star Plus"]');
    if (!logoImg || !logoImg.parentElement) return null;

    const parent = logoImg.parentElement;
    if (parent.tagName === 'DIV') {
      parent.id = 'starplus-logo-stage';
      parent.style.position = 'relative';
      parent.style.display = 'inline-flex';
      parent.style.alignItems = 'center';
      parent.style.overflow = 'visible';
      return parent;
    }

    stage = document.createElement('div');
    stage.id = 'starplus-logo-stage';
    stage.style.cssText = 'position:relative;display:inline-flex;align-items:center;overflow:visible;';
    parent.insertBefore(stage, logoImg);
    stage.appendChild(logoImg);
    return stage;
  }

  function syncLogoFestivalAccessory(holiday) {
    const existing = document.querySelectorAll('#starplus-logo-festival-svg, .sp-logo-festival-accessory');

    if (!holiday || !LOGO_FESTIVAL_ACCESSORIES[holiday.id]) {
      existing.forEach(el => el.remove());
      return;
    }

    const stage = ensureLogoStage();
    if (!stage) return;

    const current = document.getElementById('starplus-logo-festival-svg');
    if (current && current.getAttribute('data-festival') === holiday.id && current.parentElement === stage) {
      return;
    }

    existing.forEach(el => el.remove());

    const spec = LOGO_FESTIVAL_ACCESSORIES[holiday.id];
    const overlay = document.createElement('span');
    overlay.id = 'starplus-logo-festival-svg';
    overlay.className = 'sp-logo-festival-accessory';
    overlay.setAttribute('data-festival', holiday.id);
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.cssText = `position:absolute;pointer-events:none;z-index:20;overflow:visible;${spec.style}`;
    overlay.innerHTML = spec.svg.trim();
    stage.appendChild(overlay);
  }

  // =========================================================================
  // 5. UI Accent & Banner Management
  // =========================================================================

  function applyHolidayUI(holiday) {
    // Remove all previous holiday classes from both html and body
    const classesToRemove = [
      'season-active',
      'season-newyear',
      'season-valentine',
      'season-ramadan',
      'season-eid',
      'season-christmas',
      'season-halloween'
    ];
    document.documentElement.classList.remove(...classesToRemove);
    if (document.body) {
      document.body.classList.remove(...classesToRemove);
    }

    // Fallback: When outside festival periods, ensure components & logo SVG remain completely absent
    if (!holiday) {
      cleanupParticleEngine();
      syncLogoFestivalAccessory(null);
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

    // Apply active holiday class
    document.documentElement.classList.add('season-active', holiday.accentClass);

    // Synchronize miniature SVG decoration on Star Plus Travel header logo
    syncLogoFestivalAccessory(holiday);

    // Initialize existing falling particle effects untouched
    initParticleEngine(holiday);

    // Inject top announcement banner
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
  // 5. Global Public API & Testing Suite
  // =========================================================================

  window.StarPlusSeason = {
    HOLIDAYS: HOLIDAYS,
    isActive: false,
    currentHoliday: null,
    getHijriDate: getHijriDate,
    getActiveHoliday: detectActiveHoliday,
    isFestivalActive: function() {
      return detectActiveHoliday() !== null;
    },
    isNewYearMorningWindow: function(targetDate) {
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
    testNewYearLoader: function(enable) {
      if (window.StarPlusNewYearLoader && typeof window.StarPlusNewYearLoader.preview === 'function') {
        if (enable !== false) window.StarPlusNewYearLoader.preview();
      }
    },
    isHolidayScheduleActive: isHolidayScheduleActive,
    getHolidaySchedule: function() {
      return Object.keys(HOLIDAYS).map(k => {
        const h = HOLIDAYS[k];
        return {
          id: h.id,
          name: h.name,
          scheduleType: h.scheduleType,
          exactDates: h.exactDates || null,
          dateRange: h.dateRange || null,
          festivalMonth: h.festivalMonth || null,
          hijriFestivalMonth: h.hijriFestivalMonth || null,
          hijriExactRanges: h.hijriExactRanges || null
        };
      });
    },
    testDate: function(dateStr) {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return { error: 'Invalid date string. Format: YYYY-MM-DD' };
      const h = getHijriDate(d);
      const order = [
        'EID',
        'RAMADAN',
        'UAE_NATIONAL_DAY',
        'HALLOWEEN',
        'DIWALI',
        'NEW_YEAR',
        'CHRISTMAS',
        'VESAK',
        'AVURUDU',
        'VALENTINE'
      ];
      for (const key of order) {
        const holiday = HOLIDAYS[key];
        if (isHolidayScheduleActive(holiday, d, h)) {
          return { active: true, holiday: holiday.id, name: holiday.name, scheduleType: holiday.scheduleType, hijri: h };
        }
      }
      return { active: false, holiday: null, message: 'Standard default theme (no festival active outside schedule)', hijri: h };
    },
    refresh: function() {
      const active = detectActiveHoliday();
      applyHolidayUI(active);
    },
    setHolidayOverride: function(key) {
      if (!key) {
        applyHolidayUI(null);
        return;
      }
      const resolved = resolvePreviewOverride(key);
      if (resolved !== undefined) {
        applyHolidayUI(resolved);
      }
    },
    previewFestival: function(key) {
      this.setHolidayOverride(key);
    },
    toggleEffects: function() {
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
  // 6. Auto-Initialization
  // =========================================================================

  document.addEventListener('DOMContentLoaded', () => {
    const active = detectActiveHoliday();
    applyHolidayUI(active);
  });

})();
