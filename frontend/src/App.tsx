import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { fetchAllAirports, fetchFlightDeals, fetchFlights, parseSmartQueryOnBackend, trackDealClick } from './api/flights';
import type { Airport, Flight, FlightDeal, SortBy, StopsFilter } from './types/api';
import FlightCard from './components/FlightCard';

type TripType = 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';

type AirportField = {
  input: string;
  code: string;
};

type SegmentForm = {
  from: AirportField;
  to: AirportField;
  date: string;
};

type SearchRun = {
  tripType: TripType;
  passengers: number;
  segments: SegmentForm[];
};

type ParsedLeg = {
  from: string;
  to: string;
  date: string;
};

type ParsedSmartQuery = {
  tripType: TripType;
  passengers: number;
  legs: ParsedLeg[];
  returnDate?: string;
};

type DateHit = {
  iso: string;
  index: number;
};

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11
};

const PASSENGER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9
};

const MAX_PASSENGERS = 8;

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6
};

const AIRPORT_ALIASES: Record<string, string> = {
  del: 'DEL',
  delhi: 'DEL',
  newdelhi: 'DEL',
  ncr: 'DEL',
  bom: 'BOM',
  mumbai: 'BOM',
  bombay: 'BOM',
  mum: 'BOM',
  mubai: 'BOM',
  mumba: 'BOM',
  blr: 'BLR',
  bengaluru: 'BLR',
  bengalooru: 'BLR',
  bengluru: 'BLR',
  bangalore: 'BLR',
  banglore: 'BLR',
  hyd: 'HYD',
  hyderabad: 'HYD',
  hydrabad: 'HYD',
  maa: 'MAA',
  chennai: 'MAA',
  chenai: 'MAA',
  madras: 'MAA'
};

const PLACE_NOISE_WORDS = new Set([
  'typo',
  'test',
  'check',
  'please',
  'pls',
  'book',
  'booking',
  'ticket',
  'tickets',
  'flight',
  'flights',
  'trip',
  'trips',
  'mode'
]);

const PLACE_STOP_WORDS = new Set([
  ...PLACE_NOISE_WORDS,
  'family',
  'of',
  'for',
  'with',
  'under',
  'below',
  'less',
  'than',
  'budget',
  'cheap',
  'fare',
  'price',
  'current',
  'year',
  'next',
  'this',
  'return',
  'round',
  'trip',
  'one',
  'way',
  'two',
  'multi',
  'city',
  'passenger',
  'passengers',
  'pax',
  'people',
  'person',
  'traveller',
  'travellers',
  'traveler',
  'travelers',
  'adult',
  'adults',
  'kid',
  'kids',
  'child',
  'children'
]);

function startOfToday() {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function normalizeLookup(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function formatIsoDate(date: Date) {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function toYear(value?: number) {
  if (!value) return undefined;
  if (value >= 1000) return value;
  return 2000 + value;
}

function createDateFromParts(day: number, monthName: string, year?: number) {
  const month = MONTH_INDEX[monthName.toLowerCase()];
  if (month == null) return null;

  const today = startOfToday();
  const candidateYear = toYear(year) ?? today.getFullYear();
  const candidate = new Date(candidateYear, month, day);

  if (candidate.getMonth() !== month || candidate.getDate() !== day) return null;

  if (year) return candidate;

  if (candidate < today) {
    const nextYear = new Date(candidateYear + 1, month, day);
    if (nextYear.getMonth() === month && nextYear.getDate() === day) return nextYear;
  }

  return candidate;
}

function createDateFromMonthDay(monthName: string, day: number, year?: number) {
  return createDateFromParts(day, monthName, year);
}

function createDateFromNumeric(day: number, monthOneBased: number, year?: number) {
  if (monthOneBased < 1 || monthOneBased > 12 || day < 1 || day > 31) return null;
  const month = monthOneBased - 1;
  const today = startOfToday();
  const candidateYear = toYear(year) ?? today.getFullYear();
  const candidate = new Date(candidateYear, month, day);
  if (candidate.getMonth() !== month || candidate.getDate() !== day) return null;
  if (year) return candidate;
  if (candidate < today) {
    const nextYear = new Date(candidateYear + 1, month, day);
    if (nextYear.getMonth() === month && nextYear.getDate() === day) return nextYear;
  }
  return candidate;
}

function createDateFromWeekday(weekday: string, mode: 'next' | 'this' | 'on') {
  const target = WEEKDAY_INDEX[weekday.toLowerCase()];
  if (target == null) return null;

  const today = startOfToday();
  const day = today.getDay();
  let delta = target - day;

  if (mode === 'next') {
    if (delta <= 0) delta += 7;
  } else if (mode === 'this') {
    if (delta < 0) delta += 7;
  } else {
    if (delta <= 0) delta += 7;
  }

  const date = new Date(today);
  date.setDate(date.getDate() + delta);
  return date;
}

function addDays(dateIso: string, days: number) {
  const date = new Date(`${dateIso}T00:00:00`);
  date.setDate(date.getDate() + days);
  return formatIsoDate(date);
}

function clampIsoDate(value: string, minIso: string, maxIso: string) {
  if (value < minIso) return minIso;
  if (value > maxIso) return maxIso;
  return value;
}

function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) prev[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j];
  }

  return prev[b.length];
}

function similarityScore(a: string, b: string) {
  if (!a || !b) return 0;
  const distance = levenshtein(a, b);
  const maxLen = Math.max(a.length, b.length);
  return maxLen === 0 ? 1 : 1 - distance / maxLen;
}

function extractPassengers(input: string) {
  const numberMatch = input.match(
    /\b(\d{1,2})\s*(passenger|passengers|pax|people|person|travellers?|travelers?|adults?)\b/i
  );
  if (numberMatch) return Math.max(1, Math.min(MAX_PASSENGERS, Number(numberMatch[1])));

  const wordMatch = input.match(
    /\b(one|two|three|four|five|six|seven|eight|nine)\s*(passenger|passengers|pax|people|person|travellers?|travelers?|adults?)\b/i
  );
  if (wordMatch) return Math.min(PASSENGER_WORDS[wordMatch[1].toLowerCase()] ?? 1, MAX_PASSENGERS);

  if (/\bcouple\b/i.test(input)) return 2;

  const familyMatch = input.match(/\bfamily\s+of\s+(\d{1,2})\b/i);
  if (familyMatch) return Math.max(1, Math.min(MAX_PASSENGERS, Number(familyMatch[1])));

  return 1;
}

function extractDateHits(input: string) {
  const hits: DateHit[] = [];
  const seen = new Set<string>();

  const pushHit = (date: Date | null, index: number) => {
    if (!date || index < 0) return;
    const iso = formatIsoDate(date);
    const key = `${iso}-${index}`;
    if (seen.has(key)) return;
    seen.add(key);
    hits.push({ iso, index });
  };

  for (const match of input.matchAll(/\b(day after tomorrow|tomorrow|today)\b/gi)) {
    const term = (match[1] ?? '').toLowerCase();
    const offset = term === 'today' ? 0 : term === 'tomorrow' ? 1 : 2;
    const date = startOfToday();
    date.setDate(date.getDate() + offset);
    pushHit(date, match.index ?? -1);
  }

  for (const match of input.matchAll(/\b(next|this)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi)) {
    const mode = (match[1] ?? '').toLowerCase() as 'next' | 'this';
    const weekday = match[2] ?? '';
    pushHit(createDateFromWeekday(weekday, mode), match.index ?? -1);
  }

  for (const match of input.matchAll(/\bon\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi)) {
    const weekday = match[1] ?? '';
    pushHit(createDateFromWeekday(weekday, 'on'), match.index ?? -1);
  }

  for (const match of input.matchAll(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g)) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    pushHit(createDateFromNumeric(day, month, year), match.index ?? -1);
  }

  for (const match of input.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{2,4}))?\b/gi)) {
    const day = Number(match[1]);
    const monthName = match[2] ?? '';
    const year = match[3] ? Number(match[3]) : undefined;
    pushHit(createDateFromParts(day, monthName, year), match.index ?? -1);
  }

  for (const match of input.matchAll(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{2,4}))?\b/gi)) {
    const monthName = match[1] ?? '';
    const day = Number(match[2]);
    const year = match[3] ? Number(match[3]) : undefined;
    pushHit(createDateFromMonthDay(monthName, day, year), match.index ?? -1);
  }

  for (const match of input.matchAll(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/g)) {
    const idx = match.index ?? -1;
    const prefix = idx > 0 ? input.slice(Math.max(0, idx - 5), idx) : '';
    if (/\d{4}-$/.test(prefix)) continue;
    const day = Number(match[1]);
    const month = Number(match[2]);
    const year = match[3] ? Number(match[3]) : undefined;
    pushHit(createDateFromNumeric(day, month, year), idx);
  }

  return hits.sort((a, b) => a.index - b.index);
}

function cleanPlaceToken(value: string) {
  return value
    .replace(/\b(from|to|for|on|then|via|return|round\s*trip|roundtrip|one\s*way|one-way|two\s*way|2\s*way|multi\s*city|multicity|multi-city)\b/gi, ' ')
    .replace(/\b(passenger|passengers|pax|people|person|travellers?|travelers?|adults?)\b/gi, ' ')
    .replace(/\bfamily\s+of(?:\s+\d+)?\b/gi, ' ')
    .replace(/\b(typo|test|check|please|pls|book|booking|ticket|tickets|flight|flights|trip|trips|mode)\b/gi, ' ')
    .replace(/\b(under|below|less|than|budget|cheap|fare|price|current|year|next|this)\b/gi, ' ')
    .replace(/\b(rs|inr)\b/gi, ' ')
    .replace(/\b\d+(k)?\b/gi, ' ')
    .replace(/[()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizePlaceText(value: string) {
  const tokens = value
    .replace(/\bfamily\s+of(?:\s+\d+)?\b/gi, ' ')
    .replace(/[^a-z0-9\s]/gi, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  const cleanedTokens: string[] = [];
  for (const token of tokens) {
    const normalized = token.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normalized) continue;
    if (/^\d+(k)?$/i.test(normalized)) continue;
    if (PLACE_STOP_WORDS.has(normalized)) continue;
    cleanedTokens.push(token);
  }

  return cleanedTokens.join(' ').trim();
}

function dedupeConsecutive(parts: string[]) {
  const out: string[] = [];
  for (const part of parts) {
    const normalized = normalizeLookup(part);
    if (!normalized) continue;
    const prev = out[out.length - 1];
    if (prev && normalizeLookup(prev) === normalized) continue;
    out.push(part);
  }
  return out;
}

function extractRoutePlaces(input: string) {
  const stripped = input
    .replace(/\b(day after tomorrow|tomorrow|today)\b/gi, ' ')
    .replace(/\b(next|this)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, ' ')
    .replace(/\bon\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi, ' ')
    .replace(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g, ' ')
    .replace(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{2,4}))?\b/gi, ' ')
    .replace(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{2,4}))?\b/gi, ' ')
    .replace(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/g, ' ')
    .replace(/\s*(->|=>|>|-)\s*/g, ' to ')
    .replace(/\band then\b/gi, ' to ')
    .replace(/\bthen\b/gi, ' to ')
    .replace(/\bvia\b/gi, ' to ')
    .replace(/,/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const fromPattern = stripped.match(/\bfrom\s+(.+?)\s+to\s+(.+)/i);
  if (fromPattern) {
    const chain = `${fromPattern[1]} to ${fromPattern[2]}`;
    return dedupeConsecutive(chain.split(/\bto\b/i).map(cleanPlaceToken).filter(Boolean));
  }

  return dedupeConsecutive(stripped.split(/\bto\b/i).map(cleanPlaceToken).filter(Boolean));
}

function buildSegmentDates(dates: string[], count: number) {
  const base = dates[0] ?? addDays(formatIsoDate(startOfToday()), 7);
  const out: string[] = [];
  for (let i = 0; i < count; i += 1) {
    if (dates[i]) out.push(dates[i]);
    else if (i === 0) out.push(base);
    else out.push(addDays(out[i - 1], 2));
  }
  return out;
}

function parseSmartQuery(text: string, defaultDateIso?: string): ParsedSmartQuery | null {
  const input = text.trim();
  if (!input) return null;

  const passengers = extractPassengers(input);
  let places = extractRoutePlaces(input).map((part) => sanitizePlaceText(part)).filter(Boolean);
  if (places.length < 2) {
    const tokenCodes = dedupeConsecutive(
      [...input.matchAll(/\b[a-z]{3}\b/gi)]
        .map((match) => ({
          raw: match[0] ?? '',
          normalized: (match[0] ?? '').toLowerCase()
        }))
        .filter(({ raw, normalized }) => Boolean(AIRPORT_ALIASES[normalized]) || raw === raw.toUpperCase())
        .map(({ raw, normalized }) => AIRPORT_ALIASES[normalized] ?? raw.toUpperCase())
        .filter((token) => /^[A-Z]{3}$/.test(token))
    );
    if (tokenCodes.length >= 2) {
      places = tokenCodes;
    }
  }
  if (places.length < 2) return null;

  const explicitRound = /\b(return|round\s*trip|roundtrip|2\s*way|two\s*way)\b/i.test(input);
  const explicitMulti = /\b(multi\s*city|multicity|multi-city)\b/i.test(input);

  const dateHits = extractDateHits(input);
  const dateValues = dateHits.map((d) => d.iso);
  const baseDate = defaultDateIso ?? addDays(formatIsoDate(startOfToday()), 7);

  if (explicitMulti || places.length > 2) {
    const legsCount = places.length - 1;
    const dates = buildSegmentDates([dateValues[0] ?? baseDate, ...dateValues.slice(1)], legsCount);
    const legs: ParsedLeg[] = [];
    for (let i = 0; i < legsCount; i += 1) {
      legs.push({
        from: places[i],
        to: places[i + 1],
        date: dates[i]
      });
    }
    return {
      tripType: 'MULTI_CITY',
      passengers,
      legs
    };
  }

  const departureDate = dateValues[0] ?? baseDate;
  if (explicitRound) {
    let returnDate = dateValues[1] ?? addDays(departureDate, 3);
    if (returnDate < departureDate) returnDate = addDays(departureDate, 3);
    return {
      tripType: 'ROUND_TRIP',
      passengers,
      legs: [{ from: places[0], to: places[1], date: departureDate }],
      returnDate
    };
  }

  return {
    tripType: 'ONE_WAY',
    passengers,
    legs: [{ from: places[0], to: places[1], date: departureDate }]
  };
}

function airportScore(query: string, airport: Airport) {
  const q = normalizeLookup(query);
  if (!q) return 0;

  const code = airport.code.toLowerCase();
  const city = normalizeLookup(airport.city);
  let score = 0;

  if (q === code) score = 130;
  if (q === city) score = Math.max(score, 124);
  if (city.startsWith(q)) score = Math.max(score, 110);
  if (code.startsWith(q)) score = Math.max(score, 103);
  if (city.includes(q)) score = Math.max(score, 94);
  if (q.includes(code)) score = Math.max(score, 84);

  const citySimilarity = similarityScore(q, city);
  const codeSimilarity = similarityScore(q, code);
  score = Math.max(score, citySimilarity * 85, codeSimilarity * 76);

  return score;
}

function bestAirportMatch(query: string, airports: Airport[]) {
  if (airports.length === 0) return null;
  let best: Airport | null = null;
  let bestScore = 0;
  for (const airport of airports) {
    const score = airportScore(query, airport);
    if (score > bestScore) {
      bestScore = score;
      best = airport;
    }
  }
  if (!best || bestScore < 52) return null;
  return best;
}

function airportSuggestions(query: string, catalog: Airport[], limit = 8) {
  if (catalog.length === 0) return [];

  const cleaned = sanitizePlaceText(query);
  const lookup = cleaned || query;
  const normalized = normalizeLookup(lookup);
  if (normalized.length < 3) return [];

  const alias = AIRPORT_ALIASES[normalized];
  const ranked = catalog
    .map((airport) => {
      let score = airportScore(lookup, airport);
      if (alias && airport.code === alias) score = Math.max(score, 150);
      return { airport, score };
    })
    .filter((item) => item.score >= 44)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.airport.city.localeCompare(b.airport.city);
    })
    .slice(0, limit)
    .map((item) => item.airport);

  return ranked;
}

function extractCode(input: string) {
  const match = input.match(/\(([A-Za-z]{3})\)\s*$/);
  if (match) return match[1].toUpperCase();

  const upper = input.trim().toUpperCase();
  if (/^[A-Z]{3}$/.test(upper)) return upper;
  return '';
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function formatInr(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0
  }).format(amount);
}

function formatDateWithDay(dateText: string) {
  const d = new Date(`${dateText}T00:00:00`);
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function formatDurationLabel(durationMinutes: number) {
  const h = Math.floor(durationMinutes / 60);
  const m = durationMinutes % 60;
  return `${h}h ${m}m`;
}

function AirportAutocomplete({
  label,
  field,
  onChange,
  catalog,
  id,
  nightMode
}: {
  label: string;
  field: AirportField;
  onChange: (next: AirportField) => void;
  catalog: Airport[];
  id: string;
  nightMode: boolean;
}) {
  const canSearch = normalizeLookup(field.input).length >= 3;
  const suggestions = useMemo(
    () => (canSearch ? airportSuggestions(field.input, catalog) : []),
    [canSearch, field.input, catalog]
  );
  const showNoResult = canSearch && suggestions.length === 0;

  return (
    <div>
      <label className={`mb-1 block text-xs font-semibold uppercase tracking-wide ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>{label}</label>
      <input
        className={`w-full rounded-xl border px-3 py-2 text-sm shadow-sm backdrop-blur ${nightMode ? 'border-white/20 bg-slate-800/70 text-white' : 'border-white/40 bg-white/70 text-slate-900'}`}
        placeholder="City or airport"
        value={field.input}
        onChange={(e) => onChange({ input: e.target.value, code: '' })}
        list={`${id}-airports`}
        required
      />
      <datalist id={`${id}-airports`}>
        {suggestions.map((airport) => (
          <option key={airport.code} value={`${airport.city} (${airport.code})`} />
        ))}
      </datalist>
      {showNoResult ? (
        <p className={`mt-1 text-[11px] font-semibold ${nightMode ? 'text-amber-300' : 'text-rose-600'}`}>
          No matching airports.
        </p>
      ) : null}
    </div>
  );
}

function parseIsoDateSafe(value: string) {
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatDateLabel(value: string) {
  const date = parseIsoDateSafe(value);
  if (!date) return 'Select date';
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

function buildCalendarGrid(year: number, month: number) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInCurrentMonth = new Date(year, month + 1, 0).getDate();
  const daysInPreviousMonth = new Date(year, month, 0).getDate();

  const cells: Array<{ iso: string; day: number; inCurrentMonth: boolean }> = [];

  for (let i = 0; i < 42; i += 1) {
    if (i < firstDay) {
      const day = daysInPreviousMonth - firstDay + i + 1;
      const date = new Date(year, month - 1, day);
      cells.push({ iso: formatIsoDate(date), day, inCurrentMonth: false });
      continue;
    }

    const currentMonthIndex = i - firstDay;
    if (currentMonthIndex < daysInCurrentMonth) {
      const day = currentMonthIndex + 1;
      const date = new Date(year, month, day);
      cells.push({ iso: formatIsoDate(date), day, inCurrentMonth: true });
      continue;
    }

    const day = currentMonthIndex - daysInCurrentMonth + 1;
    const date = new Date(year, month + 1, day);
    cells.push({ iso: formatIsoDate(date), day, inCurrentMonth: false });
  }

  return cells;
}

function DateField({
  label,
  value,
  onChange,
  nightMode,
  required = true,
  minDate,
  maxDate
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  nightMode: boolean;
  required?: boolean;
  minDate?: string;
  maxDate?: string;
}) {
  const selectedDate = useMemo(() => parseIsoDateSafe(value) ?? startOfToday(), [value]);
  const [open, setOpen] = useState(false);
  const [viewDate, setViewDate] = useState(() => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setViewDate(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  }, [open, value, selectedDate]);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!popoverRef.current) return;
      if (popoverRef.current.contains(event.target as Node)) return;
      setOpen(false);
    };

    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const weekdayLabels = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const grid = useMemo(() => buildCalendarGrid(viewDate.getFullYear(), viewDate.getMonth()), [viewDate]);

  const selectedIso = value;
  const todayIso = formatIsoDate(startOfToday());
  const viewYear = viewDate.getFullYear();
  const viewMonth = viewDate.getMonth();
  const yearOptions = useMemo(() => {
    const selectedYear = selectedDate.getFullYear();
    const minYear = minDate ? Number(minDate.slice(0, 4)) : Math.min(selectedYear, viewYear) - 10;
    const maxYear = maxDate ? Number(maxDate.slice(0, 4)) : Math.max(selectedYear, viewYear) + 15;
    const start = Math.min(minYear, selectedYear, viewYear);
    const end = Math.max(maxYear, selectedYear, viewYear);
    return Array.from({ length: end - start + 1 }, (_, index) => start + index);
  }, [maxDate, minDate, selectedDate, viewYear]);

  const isIsoSelectable = (iso: string) => {
    if (minDate && iso < minDate) return false;
    if (maxDate && iso > maxDate) return false;
    return true;
  };

  const monthHasSelectableDate = (year: number, month: number) => {
    const start = formatIsoDate(new Date(year, month, 1));
    const end = formatIsoDate(new Date(year, month + 1, 0));
    if (minDate && end < minDate) return false;
    if (maxDate && start > maxDate) return false;
    return true;
  };

  const moveMonth = (delta: number) => {
    const target = new Date(viewDate.getFullYear(), viewDate.getMonth() + delta, 1);
    if (!monthHasSelectableDate(target.getFullYear(), target.getMonth())) return;
    setViewDate(target);
  };
  const moveYear = (delta: number) => {
    const target = new Date(viewDate.getFullYear() + delta, viewDate.getMonth(), 1);
    if (!monthHasSelectableDate(target.getFullYear(), target.getMonth())) return;
    setViewDate(target);
  };

  return (
    <div className="relative" ref={popoverRef}>
      <label className={`mb-1 block text-xs font-semibold uppercase tracking-wide ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>{label}</label>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`relative w-full rounded-xl border py-2 pl-9 pr-7 text-left text-[13px] font-medium shadow-sm backdrop-blur transition ${nightMode ? 'border-white/20 bg-slate-800/70 text-white hover:bg-slate-800/90' : 'border-white/45 bg-white/82 text-slate-900 hover:bg-white'} `}
      >
        <span className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${nightMode ? 'text-cyan-200' : 'text-sky-600'}`}>
          <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
            <path d="M7 2a1 1 0 0 1 1 1v1h8V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v2H2V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1ZM2 11h20v8a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-8Zm5 3a1 1 0 0 0 0 2h3a1 1 0 1 0 0-2H7Z" />
          </svg>
        </span>
        <span
          title={formatDateLabel(value)}
          className={`block truncate ${value ? '' : nightMode ? 'text-slate-400' : 'text-slate-500'}`}
        >
          {formatDateLabel(value)}
        </span>
        <span className={`pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>
          <svg viewBox="0 0 24 24" className={`h-4 w-4 fill-current transition ${open ? 'rotate-180' : ''}`} aria-hidden="true">
            <path d="M12 15.5a1 1 0 0 1-.7-.3l-5-5a1 1 0 1 1 1.4-1.4l4.3 4.29 4.3-4.3a1 1 0 0 1 1.4 1.42l-5 5a1 1 0 0 1-.7.29Z" />
          </svg>
        </span>
      </button>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        min={minDate}
        max={maxDate}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />

      {open ? (
        <div
          className={`calendar-pop absolute left-0 top-[4.2rem] z-50 w-[18.5rem] rounded-2xl border p-3 shadow-[0_22px_55px_rgba(15,23,42,0.25)] backdrop-blur-xl ${nightMode ? 'border-cyan-200/20 bg-slate-900/92 text-slate-100' : 'border-white/75 bg-white/92 text-slate-900'}`}
        >
          <div className="mb-2 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveYear(-1)}
                  disabled={!monthHasSelectableDate(viewYear - 1, viewMonth)}
                  className={`h-8 w-8 rounded-full border text-sm ${nightMode ? 'border-white/20 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                  aria-label="Previous year"
                >
                  «
                </button>
                <button
                  type="button"
                  onClick={() => moveMonth(-1)}
                  disabled={!monthHasSelectableDate(viewYear, viewMonth - 1)}
                  className={`h-8 w-8 rounded-full border text-sm ${nightMode ? 'border-white/20 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                  aria-label="Previous month"
                >
                  ‹
                </button>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => moveMonth(1)}
                  disabled={!monthHasSelectableDate(viewYear, viewMonth + 1)}
                  className={`h-8 w-8 rounded-full border text-sm ${nightMode ? 'border-white/20 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                  aria-label="Next month"
                >
                  ›
                </button>
                <button
                  type="button"
                  onClick={() => moveYear(1)}
                  disabled={!monthHasSelectableDate(viewYear + 1, viewMonth)}
                  className={`h-8 w-8 rounded-full border text-sm ${nightMode ? 'border-white/20 hover:bg-slate-800' : 'border-slate-200 hover:bg-slate-100'}`}
                  aria-label="Next year"
                >
                  »
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={viewMonth}
                onChange={(e) => {
                  const nextMonth = Number(e.target.value);
                  setViewDate((prev) => new Date(prev.getFullYear(), nextMonth, 1));
                }}
                className={`rounded-lg border px-2 py-1 text-xs font-semibold ${nightMode ? 'border-white/20 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-800'}`}
              >
                {monthNames.map((month, index) => (
                  <option key={month} value={index} disabled={!monthHasSelectableDate(viewYear, index)}>{month}</option>
                ))}
              </select>
              <select
                value={viewYear}
                onChange={(e) => {
                  const nextYear = Number(e.target.value);
                  setViewDate((prev) => new Date(nextYear, prev.getMonth(), 1));
                }}
                className={`rounded-lg border px-2 py-1 text-xs font-semibold ${nightMode ? 'border-white/20 bg-slate-800 text-slate-100' : 'border-slate-200 bg-white text-slate-800'}`}
              >
                {yearOptions.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </select>
            </div>
          </div>

          <div className={`mb-1 grid grid-cols-7 text-center text-[11px] font-semibold ${nightMode ? 'text-slate-400' : 'text-slate-500'}`}>
            {weekdayLabels.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-sm">
            {grid.map((cell) => {
              const isSelected = cell.iso === selectedIso;
              const isToday = cell.iso === todayIso;
              const isDisabled = !isIsoSelectable(cell.iso);
              const stateClass = isDisabled
                ? nightMode
                  ? 'cursor-not-allowed text-slate-600'
                  : 'cursor-not-allowed text-slate-300'
                : isSelected
                  ? 'bg-sky-600 text-white shadow-sm'
                  : cell.inCurrentMonth
                    ? nightMode
                      ? 'hover:bg-slate-800'
                      : 'hover:bg-slate-100'
                    : nightMode
                      ? 'text-slate-500 hover:bg-slate-800/60'
                      : 'text-slate-400 hover:bg-slate-100';
              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => {
                    onChange(cell.iso);
                    setOpen(false);
                  }}
                  className={`h-8 rounded-lg transition ${stateClass} ${isToday && !isSelected ? (nightMode ? 'ring-1 ring-cyan-300/60' : 'ring-1 ring-sky-400/70') : ''}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function SwapRouteButton({
  onClick,
  nightMode
}: {
  onClick: () => void;
  nightMode: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Swap origin and destination"
      className={`mt-6 inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-sm transition hover:-translate-y-0.5 ${
        nightMode
          ? 'border-cyan-300/35 bg-slate-800/75 text-cyan-200 hover:bg-slate-700/80'
          : 'border-sky-200 bg-white/85 text-sky-700 hover:bg-sky-50'
      }`}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
        <path d="M16.5 5a1 1 0 0 1 1.4 0l3 3a1 1 0 0 1 0 1.4l-3 3a1 1 0 1 1-1.4-1.4l1.3-1.3H4a1 1 0 1 1 0-2h13.8l-1.3-1.3a1 1 0 0 1 0-1.4ZM7.5 11.5a1 1 0 0 1 1.4 1.4L7.6 14.2H20a1 1 0 1 1 0 2H7.6l1.3 1.3a1 1 0 1 1-1.4 1.4l-3-3a1 1 0 0 1 0-1.4l3-3Z" />
      </svg>
    </button>
  );
}

function App() {
  const [tripType, setTripType] = useState<TripType>('ONE_WAY');
  const [passengers, setPassengers] = useState(1);
  const [smartQuery, setSmartQuery] = useState('');
  const [smartHint, setSmartHint] = useState<string | null>(null);
  const [smartLoading, setSmartLoading] = useState(false);
  const [formHint, setFormHint] = useState<string | null>(null);

  const [oneWay, setOneWay] = useState<SegmentForm>({
    from: { input: '', code: '' },
    to: { input: '', code: '' },
    date: '2026-03-01'
  });

  const [roundTripReturnDate, setRoundTripReturnDate] = useState('2026-03-05');
  const [multiCity, setMultiCity] = useState<SegmentForm[]>([
    { from: { input: '', code: '' }, to: { input: '', code: '' }, date: '2026-03-01' },
    { from: { input: '', code: '' }, to: { input: '', code: '' }, date: '2026-03-03' }
  ]);

  const [resultView, setResultView] = useState(false);
  const [searchRun, setSearchRun] = useState<SearchRun | null>(null);
  const [segmentResults, setSegmentResults] = useState<Flight[][]>([]);
  const [loadingResults, setLoadingResults] = useState(false);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState(0);

  const [dealFlight, setDealFlight] = useState<Flight | null>(null);
  const [dealOptions, setDealOptions] = useState<FlightDeal[]>([]);

  const [sortBy, setSortBy] = useState<SortBy>('CHEAPEST');
  const [selectedStops, setSelectedStops] = useState<Set<StopsFilter>>(new Set());
  const [selectedAirlines, setSelectedAirlines] = useState<Set<string>>(new Set());
  const [budgetMax, setBudgetMax] = useState<number | null>(null);

  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [cookieConsent, setCookieConsent] = useState<string | null>(null);
  const [nightMode, setNightMode] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const scrollRafRef = useRef<number | null>(null);
  const minTravelDate = useMemo(() => formatIsoDate(startOfToday()), []);
  const maxTravelDate = useMemo(() => {
    const date = startOfToday();
    date.setFullYear(date.getFullYear() + 2);
    return formatIsoDate(date);
  }, []);

  const airportsCatalogQuery = useQuery({
    queryKey: ['airports-catalog'],
    queryFn: fetchAllAirports,
    staleTime: 1000 * 60 * 10
  });
  const airportCatalog = airportsCatalogQuery.data ?? [];
  const airportCodeSet = useMemo(() => new Set(airportCatalog.map((airport) => airport.code)), [airportCatalog]);

  useEffect(() => {
    const saved = localStorage.getItem('safarai-cookie-consent');
    setCookieConsent(saved);
    setNightMode(localStorage.getItem('safarai-theme') === 'night');
  }, []);

  useEffect(() => {
    const onScroll = () => {
      if (scrollRafRef.current != null) return;
      scrollRafRef.current = window.requestAnimationFrame(() => {
        setScrollY(window.scrollY);
        scrollRafRef.current = null;
      });
    };

    setScrollY(window.scrollY);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (scrollRafRef.current != null) {
        window.cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  useEffect(() => {
    setOneWay((prev) => {
      const nextDate = clampIsoDate(prev.date, minTravelDate, maxTravelDate);
      if (nextDate === prev.date) return prev;
      return { ...prev, date: nextDate };
    });
  }, [maxTravelDate, minTravelDate]);

  useEffect(() => {
    setRoundTripReturnDate((prev) => {
      const minimumReturn = oneWay.date > minTravelDate ? oneWay.date : minTravelDate;
      return clampIsoDate(prev, minimumReturn, maxTravelDate);
    });
  }, [maxTravelDate, minTravelDate, oneWay.date]);

  useEffect(() => {
    setMultiCity((prev) => {
      let changed = false;
      const next = prev.map((leg) => {
        const clamped = clampIsoDate(leg.date, minTravelDate, maxTravelDate);
        if (clamped !== leg.date) changed = true;
        return changed ? { ...leg, date: clamped } : leg;
      });
      return changed ? next : prev;
    });
  }, [maxTravelDate, minTravelDate]);

  useEffect(() => {
    setPassengers((prev) => Math.min(Math.max(prev, 1), MAX_PASSENGERS));
  }, []);

  const heroProgress = clamp(scrollY / 96, 0, 1);
  const heroScale = 1 - heroProgress * 0.24;
  const detailOpacity = clamp(1 - heroProgress * 7, 0, 1);
  const showHeroDetails = heroProgress < 0.35;
  const collapseProgress = clamp((heroProgress - 0.35) / 0.65, 0, 1);
  const searchReveal = clamp((scrollY - 10) / 36, 0, 1);
  const heroPaddingPx = 32 - heroProgress * 20;
  const returnMinDate = oneWay.date > minTravelDate ? oneWay.date : minTravelDate;

  const onPassengersChange = (value: string) => {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      setPassengers(1);
      return;
    }
    setPassengers(Math.min(Math.max(parsed, 1), MAX_PASSENGERS));
  };

  const currentFlights = segmentResults[activeSegmentIndex] ?? [];
  const availableAirlines = useMemo(() => {
    const mapped = new Map<string, string>();
    for (const flight of currentFlights) {
      if (!mapped.has(flight.airlineCode)) {
        mapped.set(flight.airlineCode, flight.airlineName);
      }
    }
    return [...mapped.entries()]
      .map(([code, name]) => ({ code, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [currentFlights]);

  useEffect(() => {
    if (selectedAirlines.size === 0) return;
    const allowed = new Set(availableAirlines.map((airline) => airline.code));
    setSelectedAirlines((prev) => {
      const next = new Set([...prev].filter((code) => allowed.has(code)));
      return next.size === prev.size ? prev : next;
    });
  }, [availableAirlines, selectedAirlines.size]);

  const filteredFlights = useMemo(() => {
    const filtered = currentFlights.filter((flight) => {
      const stopMatch =
        selectedStops.size === 0 ||
        (selectedStops.has('NON_STOP') && flight.stopsCount === 0) ||
        (selectedStops.has('ONE_STOP') && flight.stopsCount === 1) ||
        (selectedStops.has('MULTI_STOP') && flight.stopsCount > 1);

      const airlineMatch = selectedAirlines.size === 0 || selectedAirlines.has(flight.airlineCode);
      const budgetMatch = budgetMax == null || flight.price <= budgetMax;
      return stopMatch && airlineMatch && budgetMatch;
    });

    return filtered.sort((a, b) => {
      if (sortBy === 'FASTEST') {
        if (a.durationMinutes === b.durationMinutes) return a.price - b.price;
        return a.durationMinutes - b.durationMinutes;
      }
      if (a.price === b.price) return a.durationMinutes - b.durationMinutes;
      return a.price - b.price;
    });
  }, [currentFlights, selectedStops, selectedAirlines, sortBy, budgetMax]);

  const activeSearchSegment = searchRun?.segments[activeSegmentIndex] ?? searchRun?.segments[0] ?? null;
  const activeRouteCode = activeSearchSegment
    ? `${activeSearchSegment.from.code} → ${activeSearchSegment.to.code}`
    : null;
  const activeRouteDate = activeSearchSegment ? formatDateWithDay(activeSearchSegment.date) : null;

  const resolveCodeFromInput = (field: AirportField) => {
    if (field.code && airportCodeSet.has(field.code)) return field.code;

    const explicit = extractCode(field.input);
    if (explicit && airportCodeSet.has(explicit)) return explicit;

    const cleaned = sanitizePlaceText(field.input);
    const normalized = normalizeLookup(cleaned || field.input);
    const aliasCode = AIRPORT_ALIASES[normalized];
    if (aliasCode && airportCodeSet.has(aliasCode)) return aliasCode;

    const matched = bestAirportMatch(cleaned || field.input, airportCatalog);
    if (matched && airportCodeSet.has(matched.code)) return matched.code;

    return '';
  };

  const normalizeSegment = (segment: SegmentForm) => {
    const from = resolveCodeFromInput(segment.from);
    const to = resolveCodeFromInput(segment.to);
    return {
      from: { ...segment.from, code: from },
      to: { ...segment.to, code: to },
      date: segment.date
    };
  };

  const getSearchSegments = () => {
    if (tripType === 'ONE_WAY') return [normalizeSegment(oneWay)];

    if (tripType === 'ROUND_TRIP') {
      const outbound = normalizeSegment(oneWay);
      return [
        outbound,
        {
          from: { input: outbound.to.input, code: outbound.to.code },
          to: { input: outbound.from.input, code: outbound.from.code },
          date: roundTripReturnDate
        }
      ];
    }

    return multiCity.map(normalizeSegment);
  };

  const submitSearch = async (e: FormEvent) => {
    e.preventDefault();

    if (airportCatalog.length === 0) {
      setFormHint('Airport catalog is loading. Please wait a moment and try again.');
      return;
    }

    const segments = getSearchSegments();
    const invalid = segments.some(
      (s) =>
        !s.from.code ||
        !s.to.code ||
        !airportCodeSet.has(s.from.code) ||
        !airportCodeSet.has(s.to.code) ||
        !s.date ||
        s.date < minTravelDate ||
        s.date > maxTravelDate
    );
    if (invalid) {
      setFormHint('Please select valid origin and destination airports before searching.');
      return;
    }
    if (tripType === 'ROUND_TRIP') {
      const outboundDate = segments[0]?.date;
      const inboundDate = segments[1]?.date;
      if (!outboundDate || !inboundDate || inboundDate < outboundDate) return;
    }

    setLoadingResults(true);
    setFormHint(null);
    try {
      const responses = await Promise.all(
        segments.map((segment) =>
          fetchFlights({ from: segment.from.code, to: segment.to.code, date: segment.date, size: 100 })
        )
      );

      setSearchRun({ tripType, passengers, segments });
      setSegmentResults(responses.map((r) => r.items));
      setActiveSegmentIndex(0);
      setResultView(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setLoadingResults(false);
    }
  };

  const resolveAirportField = async (query: string, catalog: Airport[]): Promise<AirportField | null> => {
    const cleaned = query.trim();
    if (!cleaned) return null;
    if (catalog.length === 0) return null;
    const sanitized = sanitizePlaceText(cleaned);
    const cleanedNormalized = normalizeLookup(cleaned);
    const sanitizedNormalized = normalizeLookup(sanitized);

    const pool = new Map<string, Airport>();
    for (const airport of catalog) {
      pool.set(airport.code, airport);
    }

    const directAlias = AIRPORT_ALIASES[sanitizedNormalized] ?? AIRPORT_ALIASES[cleanedNormalized];
    if (directAlias) {
      const aliasAirport = pool.get(directAlias);
      if (aliasAirport) {
        return {
          input: `${aliasAirport.city} (${aliasAirport.code})`,
          code: aliasAirport.code
        };
      }
    }

    const explicitCode = extractCode(cleaned);
    if (explicitCode) {
      const existing = pool.get(explicitCode);
      if (existing) {
        return {
          input: `${existing.city} (${existing.code})`,
          code: existing.code
        };
      }
      return {
        input: explicitCode,
        code: explicitCode
      };
    }

    const variants: string[] = [];
    const addVariant = (value: string) => {
      const trimmed = value.trim();
      if (!trimmed) return;
      const normalized = normalizeLookup(trimmed);
      if (!normalized) return;
      if (variants.some((existing) => normalizeLookup(existing) === normalized)) return;
      variants.push(trimmed);
    };

    for (const variant of [sanitized, cleaned]) {
      if (!variant) continue;
      addVariant(variant);
      const words = variant.split(/\s+/).filter(Boolean);
      if (words.length > 0) addVariant(words[0]);
      if (words.length > 1) addVariant(`${words[0]} ${words[1]}`);
      if (words.length > 0) addVariant(words[words.length - 1]);
      for (const word of words) addVariant(word);
      const normalized = normalizeLookup(variant);
      if (normalized.length >= 3) addVariant(normalized.slice(0, 3));
      if (normalized.length >= 4) addVariant(normalized.slice(0, 4));
      const aliasCode = AIRPORT_ALIASES[normalized];
      if (aliasCode) addVariant(aliasCode);
    }

    const candidates = [...pool.values()];
    if (candidates.length === 0) return null;

    let best: Airport | null = null;
    let bestScore = 0;
    for (const variant of variants) {
      if (!variant) continue;
      const aliasCode = AIRPORT_ALIASES[normalizeLookup(variant)];
      if (aliasCode) {
        const aliasAirport = candidates.find((airport) => airport.code === aliasCode);
        if (aliasAirport) {
          return {
            input: `${aliasAirport.city} (${aliasAirport.code})`,
            code: aliasAirport.code
          };
        }
      }

      for (const airport of candidates) {
        const score = airportScore(variant, airport);
        if (score > bestScore) {
          bestScore = score;
          best = airport;
        }
      }
    }

    if (!best || bestScore < 46) return null;

    return {
      input: `${best.city} (${best.code})`,
      code: best.code
    };
  };

  const applySmartQuery = async () => {
    const query = smartQuery.trim();
    if (!query) {
      setSmartHint('Try: Delhi to Mumbai for 2 Dec, return, 2 passengers');
      return;
    }

    setSmartLoading(true);
    try {
      const parsed = await parseSmartQueryOnBackend(query, oneWay.date);
      const unresolved = parsed.unresolvedPlaces ?? [];
      if (unresolved.length > 0) {
        const failedPlaces = unresolved.slice(0, 2).map((place) => `"${place}"`).join(' or ');
        setSmartHint(`Could not match ${failedPlaces}. Try city name or airport code.`);
        return;
      }

      const resolvedLegs = (parsed.legs ?? []).map((leg) => ({
        from: { input: `${leg.fromCity} (${leg.fromCode})`, code: leg.fromCode },
        to: { input: `${leg.toCity} (${leg.toCode})`, code: leg.toCode },
        date: clampIsoDate(leg.date, minTravelDate, maxTravelDate)
      }));

      if (resolvedLegs.length === 0) {
        setSmartHint(parsed.message ?? 'Could not parse route. Try DEL to BOM on 2 Dec.');
        return;
      }

      const parsedPassengers = Number.isFinite(parsed.passengers) ? parsed.passengers : 1;
      setPassengers(Math.min(Math.max(parsedPassengers, 1), MAX_PASSENGERS));
      if (parsed.tripType === 'MULTI_CITY') {
        const limited = resolvedLegs.slice(0, 4).map((leg) => ({
          from: leg.from,
          to: leg.to,
          date: leg.date
        }));

        const normalizedMulti = limited.length >= 2
          ? limited
          : [
              limited[0],
              {
                from: { input: '', code: '' },
                to: { input: '', code: '' },
                date: addDays(limited[0].date, 2)
              }
            ];

        setTripType('MULTI_CITY');
        setMultiCity(normalizedMulti);
        setSmartHint(null);
        setFormHint(null);
        return;
      }

      const firstLeg = resolvedLegs[0];
      setOneWay({
        from: firstLeg.from,
        to: firstLeg.to,
        date: firstLeg.date
      });

      if (parsed.tripType === 'ROUND_TRIP') {
        setTripType('ROUND_TRIP');
        const minimumReturn = firstLeg.date > minTravelDate ? firstLeg.date : minTravelDate;
        const candidateReturn = parsed.returnDate ?? addDays(firstLeg.date, 3);
        setRoundTripReturnDate(clampIsoDate(candidateReturn < minimumReturn ? minimumReturn : candidateReturn, minimumReturn, maxTravelDate));
      } else {
        setTripType('ONE_WAY');
      }

      setSmartHint(null);
      setFormHint(null);
    } catch {
      setSmartHint('Smart query is unavailable right now. Please try again.');
    } finally {
      setSmartLoading(false);
    }
  };

  const updateMultiCity = (index: number, next: SegmentForm) => {
    setMultiCity((prev) => prev.map((segment, i) => (i === index ? next : segment)));
  };

  const addMultiCityLeg = () => {
    setMultiCity((prev) => {
      if (prev.length >= 4) return prev;
      const lastDate = prev[prev.length - 1]?.date ?? minTravelDate;
      const nextDate = clampIsoDate(addDays(lastDate, 2), minTravelDate, maxTravelDate);
      return [...prev, { from: { input: '', code: '' }, to: { input: '', code: '' }, date: nextDate }];
    });
  };

  const removeMultiCityLeg = (index: number) => {
    setMultiCity((prev) => (prev.length <= 2 ? prev : prev.filter((_, i) => i !== index)));
  };

  const toggleStops = (value: StopsFilter) => {
    setSelectedStops((prev) => {
      const next = new Set(prev);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return next;
    });
  };

  const toggleAirline = (code: string) => {
    setSelectedAirlines((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const onViewDeal = async (flight: Flight) => {
    setDealFlight(flight);
    try {
      const options = await fetchFlightDeals(flight.id);
      setDealOptions(options);
    } catch {
      setDealOptions([]);
    }
  };

  const openDeal = async (flight: Flight, deal: FlightDeal) => {
    try {
      await trackDealClick(flight.id);
    } catch {
      // Non-blocking click analytics
    }
    window.open(deal.dealUrl, '_blank', 'noopener,noreferrer');
  };

  const onConsent = (status: 'accepted' | 'rejected') => {
    localStorage.setItem('safarai-cookie-consent', status);
    setCookieConsent(status);
  };

  const toggleTheme = () => {
    setNightMode((prev) => {
      const next = !prev;
      localStorage.setItem('safarai-theme', next ? 'night' : 'day');
      return next;
    });
  };

  const tripButtonClass = (value: TripType) => {
    if (tripType === value) {
      return nightMode
        ? 'bg-sky-500 text-white border border-sky-400'
        : 'bg-slate-900 text-white border border-slate-900';
    }

    return nightMode
      ? 'bg-slate-800 text-slate-300 border border-slate-600'
      : 'bg-white text-slate-700 border border-slate-200';
  };

  const FilterContent = (
    <div className="space-y-5">
      <div>
        <label className={`mb-2 block text-xs font-semibold uppercase ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Sort by</label>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as SortBy)}
          className={`w-full rounded-md border px-3 py-2 text-sm ${nightMode ? 'border-slate-600 bg-slate-800 text-white' : 'border-slate-300 bg-white text-slate-900'}`}
        >
          <option value="CHEAPEST">Cheapest</option>
          <option value="FASTEST">Fastest</option>
        </select>
      </div>

      <div>
        <p className={`mb-2 text-xs font-semibold uppercase ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Stops</p>
        <div className={`space-y-2 text-sm ${nightMode ? 'text-slate-100' : 'text-slate-800'}`}>
          <label className="flex items-center gap-2"><input type="checkbox" checked={selectedStops.has('NON_STOP')} onChange={() => toggleStops('NON_STOP')} /> Non-stop</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={selectedStops.has('ONE_STOP')} onChange={() => toggleStops('ONE_STOP')} /> 1 stop</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={selectedStops.has('MULTI_STOP')} onChange={() => toggleStops('MULTI_STOP')} /> More than 1 stop</label>
        </div>
      </div>

      <div>
        <p className={`mb-2 text-xs font-semibold uppercase ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Budget</p>
        <input
          type="number"
          min={1000}
          step={100}
          value={budgetMax ?? ''}
          onChange={(e) => setBudgetMax(e.target.value ? Number(e.target.value) : null)}
          placeholder="e.g. 5000"
          className={`w-full rounded-md border px-3 py-2 text-sm ${nightMode ? 'border-slate-600 bg-slate-800 text-white' : 'border-slate-300 bg-white text-slate-900'}`}
        />
      </div>

      <div>
        <p className={`mb-2 text-xs font-semibold uppercase ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Airline</p>
        <div className={`max-h-56 space-y-2 overflow-auto text-sm ${nightMode ? 'text-slate-100' : 'text-slate-800'}`}>
          {availableAirlines.map((airline) => (
            <label key={airline.code} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedAirlines.has(airline.code)}
                onChange={() => toggleAirline(airline.code)}
              />
              {airline.name}
            </label>
          ))}
          {availableAirlines.length === 0 ? (
            <p className={`text-xs ${nightMode ? 'text-slate-400' : 'text-slate-500'}`}>
              No airlines available for this result.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );

  if (dealFlight) {
    return (
      <div className={`${nightMode ? 'bg-[radial-gradient(circle_at_20%_10%,#0f172a_0%,#020617_55%,#000000_100%)] text-slate-100' : 'bg-[radial-gradient(circle_at_20%_10%,#dbeafe_0%,#f8fafc_45%,#ecfeff_100%)] text-slate-900'} min-h-screen`}>
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className={`absolute -left-24 top-24 h-64 w-64 rounded-full blur-3xl ${nightMode ? 'bg-cyan-400/10' : 'bg-cyan-300/40'}`} />
          <div className={`absolute -right-24 top-44 h-72 w-72 rounded-full blur-3xl ${nightMode ? 'bg-fuchsia-500/10' : 'bg-indigo-300/35'}`} />
        </div>
        <header className="sticky top-0 z-30 px-3 pt-3">
          <div className={`mx-auto max-w-6xl overflow-hidden rounded-2xl border shadow-[0_20px_45px_rgba(15,23,42,0.22)] backdrop-blur-xl ${nightMode ? 'border-cyan-200/20 bg-slate-950/72' : 'border-white/70 bg-white/72'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 md:px-4">
              <button
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition ${nightMode ? 'border-cyan-300/40 bg-slate-900/70 text-cyan-100 hover:bg-slate-800' : 'border-sky-200 bg-white/80 text-sky-700 hover:bg-sky-50'}`}
                onClick={() => setDealFlight(null)}
              >
                <span aria-hidden>←</span>
                Back to Results
              </button>

              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-sky-500">SafarAI</p>
                <h1 className={`brand-wordmark text-lg font-black ${nightMode ? 'text-white' : 'text-slate-900'}`}>SafarAI Deals</h1>
              </div>

              <button
                onClick={toggleTheme}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] ${nightMode ? 'border-white/25 bg-slate-900/70 text-slate-100' : 'border-slate-200 bg-white/80 text-slate-700'}`}
              >
                {nightMode ? 'Day Mode' : 'Night Mode'}
              </button>
            </div>

            <div className={`flex flex-wrap items-center gap-2 border-t px-3 py-2 md:px-4 ${nightMode ? 'border-white/10' : 'border-slate-200/70'}`}>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-cyan-400/15 text-cyan-200' : 'bg-sky-100 text-sky-700'}`}>
                {dealFlight.fromAirport} → {dealFlight.toAirport}
              </span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-fuchsia-400/15 text-fuchsia-200' : 'bg-indigo-100 text-indigo-700'}`}>
                {formatDateWithDay(dealFlight.departureDate)}
              </span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-emerald-400/15 text-emerald-200' : 'bg-emerald-100 text-emerald-700'}`}>
                {dealFlight.departureTime.slice(0, 5)} to {dealFlight.arrivalTime.slice(0, 5)} • {formatDurationLabel(dealFlight.durationMinutes)}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl px-4 py-6">
          <div className={`mb-4 rounded-2xl border p-5 shadow-[0_20px_50px_rgba(15,23,42,0.2)] backdrop-blur-xl ${nightMode ? 'border-white/15 bg-slate-900/55' : 'border-white/70 bg-white/65'}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-base font-bold">{dealFlight.airlineName}</p>
                <p className="text-xs text-slate-500">{dealFlight.fromAirport} to {dealFlight.toAirport}</p>
              </div>
              <div className="text-right text-sm">
                <p className="font-semibold">{formatDateWithDay(dealFlight.departureDate)}</p>
                <p className="text-xs text-slate-500">{dealFlight.departureTime.slice(0, 5)} to {dealFlight.arrivalTime.slice(0, 5)} • {formatDurationLabel(dealFlight.durationMinutes)}</p>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            {dealOptions.length === 0 ? (
              <p className={`rounded-xl border p-4 text-sm ${nightMode ? 'border-white/15 bg-slate-900/55 text-slate-300' : 'border-slate-200 bg-white text-slate-600'}`}>
                No deal links available for this flight yet.
              </p>
            ) : null}
            {dealOptions.map((deal, index) => (
              <article key={deal.id} className={`rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-xl backdrop-blur-xl ${nightMode ? 'border-white/15 bg-slate-900/55' : 'border-white/70 bg-white/65'}`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-bold">{deal.platformName}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold">{formatInr(deal.dealPrice)}</p>
                    {index === 0 ? <p className="text-xs font-semibold text-emerald-500">Lowest fare</p> : null}
                    <button
                      className="mt-1 rounded-lg bg-sky-700 px-3 py-1 text-sm font-semibold text-white hover:bg-sky-600"
                      onClick={() => openDeal(dealFlight, deal)}
                    >
                      Book
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (resultView) {
    return (
      <div className={`${nightMode ? 'bg-slate-950 text-slate-100' : 'bg-gradient-to-b from-slate-100 via-white to-sky-50'} min-h-screen pb-20 md:pb-0`}>
        <div className="pointer-events-none fixed inset-0 overflow-hidden">
          <div className={`absolute left-0 top-24 h-64 w-64 rounded-full blur-3xl ${nightMode ? 'bg-sky-500/10' : 'bg-sky-200/45'}`} />
          <div className={`absolute right-0 top-56 h-64 w-64 rounded-full blur-3xl ${nightMode ? 'bg-violet-500/10' : 'bg-indigo-200/40'}`} />
        </div>
        <header className="sticky top-0 z-30 px-3 pt-3">
          <div className={`mx-auto max-w-6xl overflow-hidden rounded-2xl border shadow-[0_20px_45px_rgba(15,23,42,0.22)] backdrop-blur-xl ${nightMode ? 'border-cyan-200/20 bg-slate-950/74' : 'border-white/75 bg-white/74'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 md:px-4">
              <button
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] transition ${nightMode ? 'border-cyan-300/40 bg-slate-900/70 text-cyan-100 hover:bg-slate-800' : 'border-sky-200 bg-white/80 text-sky-700 hover:bg-sky-50'}`}
                onClick={() => setResultView(false)}
              >
                <span aria-hidden>←</span>
                Back to Search
              </button>

              <div className="text-center">
                <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-sky-500">Smart Flight Finder</p>
                <h1 className={`brand-wordmark text-lg font-black ${nightMode ? 'text-white' : 'text-slate-900'}`}>SafarAI Results</h1>
              </div>

              <button
                onClick={toggleTheme}
                className={`rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] ${nightMode ? 'border-white/25 bg-slate-900/70 text-slate-100' : 'border-slate-200 bg-white/80 text-slate-700'}`}
              >
                {nightMode ? 'Day Mode' : 'Night Mode'}
              </button>
            </div>

            <div className={`flex flex-wrap items-center gap-2 border-t px-3 py-2 md:px-4 ${nightMode ? 'border-white/10' : 'border-slate-200/70'}`}>
              {activeRouteCode ? (
                <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-cyan-400/15 text-cyan-200' : 'bg-sky-100 text-sky-700'}`}>
                  {activeRouteCode}
                </span>
              ) : null}
              {activeRouteDate ? (
                <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-fuchsia-400/15 text-fuchsia-200' : 'bg-indigo-100 text-indigo-700'}`}>
                  {activeRouteDate}
                </span>
              ) : null}
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-emerald-400/15 text-emerald-200' : 'bg-emerald-100 text-emerald-700'}`}>
                {searchRun?.tripType.replace('_', ' ')}
              </span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-amber-400/15 text-amber-200' : 'bg-amber-100 text-amber-700'}`}>
                {searchRun?.passengers} passenger{searchRun?.passengers === 1 ? '' : 's'}
              </span>
              <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ${nightMode ? 'bg-violet-400/15 text-violet-200' : 'bg-violet-100 text-violet-700'}`}>
                {filteredFlights.length} fare{filteredFlights.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-5">
          <div className="mb-3 flex flex-wrap gap-2">
            {budgetMax ? <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">Budget: up to ₹{budgetMax}</span> : null}
            {selectedStops.size > 0 ? <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">Stops filter active</span> : null}
            {selectedAirlines.size > 0 ? <span className="rounded-full bg-sky-100 px-3 py-1 text-xs font-semibold text-sky-800">Airline filter active</span> : null}
          </div>

          {searchRun && searchRun.segments.length > 1 ? (
            <div className="mb-4 flex flex-wrap gap-2">
              {searchRun.segments.map((segment, idx) => (
                <button
                  key={`${segment.from.code}-${segment.to.code}-${segment.date}-${idx}`}
                  className={`rounded-full px-3 py-1 text-sm ${idx === activeSegmentIndex ? 'bg-slate-900 text-white' : 'bg-slate-200 text-slate-700'}`}
                  onClick={() => setActiveSegmentIndex(idx)}
                >
                  {segment.from.code} to {segment.to.code} ({segment.date})
                </button>
              ))}
            </div>
          ) : null}

          <div className="grid gap-4 md:grid-cols-[260px,1fr]">
            <aside className={`hidden h-fit rounded-xl border p-4 shadow-sm md:sticky md:top-32 md:block ${nightMode ? 'border-white/15 bg-slate-900/70' : 'border-slate-200 bg-white'}`}>
              {FilterContent}
            </aside>

            <section className="space-y-3">
              {loadingResults ? <p className="text-sm text-slate-500">Loading flights...</p> : null}
              {!loadingResults && filteredFlights.length === 0 ? (
                <p className={`rounded-xl border p-6 text-center text-sm ${nightMode ? 'border-white/15 bg-slate-900/70 text-slate-300' : 'border-slate-200 bg-white text-slate-600'}`}>
                  No flights found for this route/date with selected filters.
                </p>
              ) : null}
              {filteredFlights.map((flight) => (
                <FlightCard key={flight.id} flight={flight} onViewDeal={onViewDeal} nightMode={nightMode} />
              ))}
            </section>
          </div>
        </main>

        <button className="fixed bottom-4 right-4 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white md:hidden" onClick={() => setMobileFilterOpen(true)}>
          Filters
        </button>

        {mobileFilterOpen ? (
          <div className="fixed inset-0 z-50 bg-black/50 md:hidden" onClick={() => setMobileFilterOpen(false)}>
            <div className={`absolute bottom-0 w-full rounded-t-2xl p-4 ${nightMode ? 'bg-slate-900 text-white' : 'bg-white'}`} onClick={(e) => e.stopPropagation()}>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-semibold">Filters</h2>
                <button onClick={() => setMobileFilterOpen(false)} className="text-sm text-slate-500">Close</button>
              </div>
              {FilterContent}
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className={`${nightMode ? 'bg-slate-950 text-slate-100' : 'bg-[radial-gradient(circle_at_20%_20%,#dbeafe_0%,#f8fafc_42%,#ecfeff_100%)]'} min-h-screen pb-0`}>
      <section className="relative h-[116vh] overflow-hidden">
        <div className={`pointer-events-none absolute -left-16 top-12 h-56 w-56 rounded-full blur-2xl ${nightMode ? 'bg-cyan-500/15' : 'bg-cyan-300/40'}`} />
        <div className={`pointer-events-none absolute -right-20 top-20 h-64 w-64 rounded-full blur-2xl ${nightMode ? 'bg-fuchsia-500/12' : 'bg-violet-300/35'}`} />
        <div className={`pointer-events-none absolute bottom-16 left-1/3 h-48 w-48 rounded-full blur-2xl ${nightMode ? 'bg-emerald-500/8' : 'bg-emerald-200/35'}`} />
        <div className="sticky top-0 h-screen px-4">
          <div className="relative mx-auto h-full w-full max-w-6xl">
            <button onClick={toggleTheme} className="absolute right-0 top-4 z-30 rounded-full border border-white/20 px-3 py-1 text-xs font-semibold">
              {nightMode ? 'Day Mode' : 'Night Mode'}
            </button>

            <div
              className="fixed left-1/2 top-4 z-50"
              style={{
                opacity: collapseProgress,
                transform: `translateX(-50%) translateY(${(1 - collapseProgress) * -8}px) scale(${0.86 + collapseProgress * 0.14})`,
                willChange: 'transform, opacity'
              }}
            >
              <div className={`brand-chip-shell ${nightMode ? 'brand-chip-shell-night' : 'brand-chip-shell-day'}`}>
                <div className={`brand-chip-inner ${nightMode ? 'brand-chip-inner-night' : 'brand-chip-inner-day'}`}>
                  <span className="brand-chip-sheen" />
                  <div className="relative flex items-center gap-2.5 px-5 py-2.5">
                    <span className="h-2 w-2 rounded-full bg-sky-500 shadow-[0_0_18px_rgba(14,165,233,0.9)]" />
                    <p className={`brand-wordmark text-[1.05rem] font-black tracking-tight ${nightMode ? 'text-white' : 'text-slate-900'}`}>SafarAI</p>
                    <span className={`ml-1 hidden text-[9px] font-semibold uppercase tracking-[0.24em] md:inline ${nightMode ? 'text-slate-300/90' : 'text-slate-600'}`}>
                      Har Safar Ho Smart
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div
              className={`absolute left-1/2 z-40 w-full max-w-5xl -translate-x-1/2 rounded-[2.5rem] border p-8 text-center shadow-[0_30px_80px_rgba(2,132,199,0.18)] backdrop-blur-md transition-[transform,opacity] duration-200 ease-out ${
                nightMode ? 'border-white/15 bg-slate-900/45' : 'border-white/50 bg-white/25'
              }`}
              style={{
                top: `${15 - heroProgress * 11}%`,
                transform: `translateX(-50%) scale(${heroScale})`,
                transformOrigin: 'top center',
                padding: `${heroPaddingPx}px`,
                opacity: 1 - collapseProgress * 0.97,
                willChange: 'transform, opacity'
              }}
            >
              {showHeroDetails ? (
                <p
                  className="mb-3 text-xs font-semibold uppercase tracking-[0.35em] text-sky-500"
                  style={{ opacity: detailOpacity }}
                >
                  Next-Gen Fare Intelligence
                </p>
              ) : null}

              <h1
                className={`font-black leading-tight text-5xl md:text-7xl ${
                  nightMode
                    ? 'bg-gradient-to-r from-sky-300 via-cyan-300 to-indigo-300 bg-clip-text text-transparent'
                    : 'bg-gradient-to-r from-sky-400 via-cyan-500 to-indigo-500 bg-clip-text text-transparent'
                }`}
              >
                SafarAI
              </h1>

              {showHeroDetails ? (
                <p
                  className={`mx-auto mt-5 max-w-2xl text-sm md:text-base hero-tagline ${nightMode ? 'text-slate-300' : 'text-slate-700'}`}
                  style={{ opacity: detailOpacity }}
                >
                  Har Safar Ho Smart
                </p>
              ) : null}

              {showHeroDetails ? (
                <p
                  className={`mx-auto mt-2 max-w-2xl text-xs md:text-sm ${nightMode ? 'text-slate-400' : 'text-slate-600'}`}
                  style={{ opacity: detailOpacity }}
                >
                  Find the fare. Catch the vibe. Book before prices spike.
                </p>
              ) : null}

              {showHeroDetails ? (
                <a
                  href="#search-panel"
                  className="mt-8 inline-block rounded-full bg-slate-900 px-6 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
                  style={{ opacity: detailOpacity }}
                >
                  Start Searching
                </a>
              ) : null}
            </div>

            <main
              id="search-panel"
              className="absolute left-1/2 top-1/2 z-20 w-full max-w-6xl px-0 transition-[transform,opacity] duration-150 ease-out"
              style={{
                opacity: searchReveal,
                transform: `translate(-50%, ${(1 - searchReveal) * 48}px)`,
                willChange: 'transform, opacity'
              }}
            >
              <form onSubmit={submitSearch} className={`w-full rounded-[2rem] border p-5 shadow-[0_18px_50px_rgba(15,23,42,0.16)] backdrop-blur-md ${nightMode ? 'border-white/20 bg-slate-900/65' : 'border-white/60 bg-white/72'}`}>
                <div className={`mb-4 rounded-2xl border p-3 ${nightMode ? 'border-white/20 bg-slate-900/45' : 'border-white/60 bg-white/55'}`}>
                  <label className={`mb-2 block text-xs font-semibold uppercase tracking-[0.24em] ${nightMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    Smart Query (Beta)
                  </label>
                  <div className="flex flex-col gap-2 md:flex-row">
                    <input
                      value={smartQuery}
                      onChange={(e) => {
                        setSmartQuery(e.target.value);
                        if (smartHint) setSmartHint(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void applySmartQuery();
                        }
                      }}
                      className={`w-full rounded-xl border px-3 py-2 text-sm shadow-sm ${nightMode ? 'border-white/20 bg-slate-800/70 text-white' : 'border-white/40 bg-white/80 text-slate-900'}`}
                      placeholder="Try: delhi to mumbai next friday return 2 passengers | del-bom 2 dec | delhi to mumbai to chennai 2 dec 5 dec"
                    />
                    <button
                      type="button"
                      className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-600"
                      onClick={() => {
                        void applySmartQuery();
                      }}
                    >
                      {smartLoading ? 'Parsing...' : 'Apply'}
                    </button>
                  </div>
                  {smartHint ? (
                    <p className={`mt-2 text-xs font-semibold ${nightMode ? 'text-amber-300' : 'text-rose-600'}`}>{smartHint}</p>
                  ) : null}
                </div>

                <div className="mb-4 flex flex-wrap gap-2">
                  {([
                    ['ONE_WAY', 'One Way'],
                    ['ROUND_TRIP', 'Return'],
                    ['MULTI_CITY', 'Multi City']
                  ] as const).map(([value, label]) => (
                    <button key={value} type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${tripButtonClass(value)}`} onClick={() => setTripType(value)}>
                      {label}
                    </button>
                  ))}
                </div>

                {tripType === 'ONE_WAY' ? (
                  <div className="grid gap-3 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                        <AirportAutocomplete
                          label="From"
                          id="single-from"
                          field={oneWay.from}
                          onChange={(from) => {
                            setOneWay((s) => ({ ...s, from }));
                            if (formHint) setFormHint(null);
                          }}
                          catalog={airportCatalog}
                          nightMode={nightMode}
                        />
                        <SwapRouteButton
                          nightMode={nightMode}
                          onClick={() => setOneWay((s) => ({ ...s, from: s.to, to: s.from }))}
                        />
                        <AirportAutocomplete
                          label="To"
                          id="single-to"
                          field={oneWay.to}
                          onChange={(to) => {
                            setOneWay((s) => ({ ...s, to }));
                            if (formHint) setFormHint(null);
                          }}
                          catalog={airportCatalog}
                          nightMode={nightMode}
                        />
                      </div>
                    </div>

                    <div className="md:col-span-3">
                      <DateField
                        label="Departure"
                        value={oneWay.date}
                        onChange={(date) => setOneWay((s) => ({ ...s, date }))}
                        nightMode={nightMode}
                        minDate={minTravelDate}
                        maxDate={maxTravelDate}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className={`mb-1 block text-xs font-semibold uppercase tracking-wide ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Passengers</label>
                      <input type="number" min={1} max={MAX_PASSENGERS} value={passengers} onChange={(e) => onPassengersChange(e.target.value)} className={`w-full rounded-xl border px-3 py-2 text-sm shadow-sm ${nightMode ? 'border-white/20 bg-slate-800/70 text-white' : 'border-white/40 bg-white/70'}`} />
                    </div>

                    <div className="flex items-end md:col-span-3">
                      <button type="submit" className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700">
                        {loadingResults ? 'Searching...' : 'Search Flights'}
                      </button>
                    </div>
                  </div>
                ) : null}

                {tripType === 'ROUND_TRIP' ? (
                  <div className="grid gap-3 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                        <AirportAutocomplete
                          label="From"
                          id="rt-from"
                          field={oneWay.from}
                          onChange={(from) => {
                            setOneWay((s) => ({ ...s, from }));
                            if (formHint) setFormHint(null);
                          }}
                          catalog={airportCatalog}
                          nightMode={nightMode}
                        />
                        <SwapRouteButton
                          nightMode={nightMode}
                          onClick={() => setOneWay((s) => ({ ...s, from: s.to, to: s.from }))}
                        />
                        <AirportAutocomplete
                          label="To"
                          id="rt-to"
                          field={oneWay.to}
                          onChange={(to) => {
                            setOneWay((s) => ({ ...s, to }));
                            if (formHint) setFormHint(null);
                          }}
                          catalog={airportCatalog}
                          nightMode={nightMode}
                        />
                      </div>
                    </div>

                    <div className="md:col-span-2">
                      <DateField
                        label="Departure"
                        value={oneWay.date}
                        onChange={(date) => setOneWay((s) => ({ ...s, date }))}
                        nightMode={nightMode}
                        minDate={minTravelDate}
                        maxDate={maxTravelDate}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <DateField
                        label="Return"
                        value={roundTripReturnDate}
                        onChange={(date) => setRoundTripReturnDate(date < returnMinDate ? returnMinDate : date)}
                        nightMode={nightMode}
                        minDate={returnMinDate}
                        maxDate={maxTravelDate}
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className={`mb-1 block text-xs font-semibold uppercase tracking-wide ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Passengers</label>
                      <input type="number" min={1} max={MAX_PASSENGERS} value={passengers} onChange={(e) => onPassengersChange(e.target.value)} className={`w-full rounded-xl border px-3 py-2 text-sm shadow-sm ${nightMode ? 'border-white/20 bg-slate-800/70 text-white' : 'border-white/40 bg-white/70'}`} />
                    </div>

                    <div className="flex items-end md:col-span-2">
                      <button type="submit" className="w-full rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-700">
                        {loadingResults ? 'Searching...' : 'Search Flights'}
                      </button>
                    </div>
                  </div>
                ) : null}

                {tripType === 'MULTI_CITY' ? (
                  <div className="space-y-3">
                    {multiCity.map((leg, idx) => (
                      <div key={idx} className={`grid gap-3 rounded-2xl border p-3 md:grid-cols-12 ${nightMode ? 'border-white/20 bg-slate-900/40' : 'border-white/50 bg-white/45'}`}>
                        <div className="md:col-span-4">
                          <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-2">
                            <AirportAutocomplete
                              label="From"
                              id={`multi-from-${idx}`}
                              field={leg.from}
                              onChange={(from) => {
                                updateMultiCity(idx, { ...leg, from });
                                if (formHint) setFormHint(null);
                              }}
                              catalog={airportCatalog}
                              nightMode={nightMode}
                            />
                            <SwapRouteButton
                              nightMode={nightMode}
                              onClick={() => updateMultiCity(idx, { ...leg, from: leg.to, to: leg.from })}
                            />
                            <AirportAutocomplete
                              label="To"
                              id={`multi-to-${idx}`}
                              field={leg.to}
                              onChange={(to) => {
                                updateMultiCity(idx, { ...leg, to });
                                if (formHint) setFormHint(null);
                              }}
                              catalog={airportCatalog}
                              nightMode={nightMode}
                            />
                          </div>
                        </div>
                        <div className="md:col-span-3">
                          <DateField
                            label="Date"
                            value={leg.date}
                            onChange={(date) => updateMultiCity(idx, { ...leg, date })}
                            nightMode={nightMode}
                            minDate={minTravelDate}
                            maxDate={maxTravelDate}
                          />
                        </div>
                        <div className="md:col-span-2">
                          <label className={`mb-1 block text-xs font-semibold uppercase tracking-wide ${nightMode ? 'text-slate-300' : 'text-slate-500'}`}>Passengers</label>
                          <input type="number" min={1} max={MAX_PASSENGERS} value={passengers} onChange={(e) => onPassengersChange(e.target.value)} className={`w-full rounded-xl border px-3 py-2 text-sm ${nightMode ? 'border-white/20 bg-slate-800/70 text-white' : 'border-white/40 bg-white/70'}`} />
                        </div>
                        <div className="flex items-end gap-2 md:col-span-3">
                          <button type="button" onClick={() => removeMultiCityLeg(idx)} className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm">Remove</button>
                        </div>
                      </div>
                    ))}

                    <div className="flex flex-wrap items-center gap-3">
                      <button type="button" onClick={addMultiCityLeg} className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-700">+ Add city</button>
                      <button type="submit" className="rounded-full bg-slate-900 px-5 py-2 text-sm font-semibold text-white">{loadingResults ? 'Searching...' : 'Search Flights'}</button>
                    </div>
                  </div>
                ) : null}
                {formHint ? (
                  <p className={`mt-4 text-xs font-semibold ${nightMode ? 'text-amber-300' : 'text-rose-600'}`}>
                    {formHint}
                  </p>
                ) : null}
              </form>
            </main>
          </div>
        </div>
      </section>

      {!cookieConsent ? (
        <div className={`fixed bottom-0 left-0 right-0 border-t p-3 text-sm shadow-lg ${nightMode ? 'border-white/10 bg-slate-950 text-slate-200' : 'border-slate-200 bg-white'}`}>
          <div className="mx-auto flex max-w-6xl flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <p>SafarAI uses basic cookies for anonymous analytics and performance.</p>
            <div className="flex gap-2">
              <button className="rounded border border-slate-300 px-3 py-1" onClick={() => onConsent('rejected')}>Reject</button>
              <button className="rounded bg-slate-900 px-3 py-1 text-white" onClick={() => onConsent('accepted')}>Accept</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default App;
