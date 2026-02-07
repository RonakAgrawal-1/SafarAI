import type { SortBy, StopsFilter } from '../types/api';

export type TripType = 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';

export type ParsedSegment = {
  fromCode?: string;
  toCode?: string;
  date?: string;
};

export type ParsedIntent = {
  tripType?: TripType;
  segments: ParsedSegment[];
  passengers?: number;
  budgetMax?: number;
  stops?: StopsFilter;
  sortBy?: SortBy;
  airlines: string[];
  confidence: number;
  missingFields: string[];
};

const AIRPORT_LOOKUP: Record<string, string> = {
  del: 'DEL',
  delhi: 'DEL',
  bom: 'BOM',
  mumbai: 'BOM',
  blr: 'BLR',
  bengaluru: 'BLR',
  bangalore: 'BLR',
  hyd: 'HYD',
  hyderabad: 'HYD',
  maa: 'MAA',
  chennai: 'MAA'
};

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function resolvePlaceToCode(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const clean = input.trim().toLowerCase();
  if (!clean) return undefined;

  const iata = clean.toUpperCase();
  if (/^[A-Z]{3}$/.test(iata)) return iata;

  return AIRPORT_LOOKUP[clean] ?? undefined;
}

function resolveNextWeekday(targetWeekday: number): Date {
  const now = new Date();
  const day = now.getDay();
  let diff = (targetWeekday - day + 7) % 7;
  if (diff === 0) diff = 7;
  const next = new Date(now);
  next.setDate(now.getDate() + diff);
  return next;
}

function parseDatePhrase(input: string | undefined): string | undefined {
  if (!input) return undefined;
  const raw = input.trim().toLowerCase();
  if (!raw) return undefined;

  if (raw.includes('today')) return toIsoDate(new Date());
  if (raw.includes('tomorrow')) {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toIsoDate(d);
  }

  const weekdays: Record<string, number> = {
    sunday: 0,
    monday: 1,
    tuesday: 2,
    wednesday: 3,
    thursday: 4,
    friday: 5,
    saturday: 6
  };

  for (const [name, idx] of Object.entries(weekdays)) {
    if (raw.includes(`next ${name}`)) return toIsoDate(resolveNextWeekday(idx));
  }

  const iso = raw.match(/(20\d{2}-\d{2}-\d{2})/);
  if (iso) return iso[1];

  const dmy = raw.match(/(\d{1,2})\/(\d{1,2})\/(20\d{2})/);
  if (dmy) {
    const d = Number(dmy[1]);
    const m = Number(dmy[2]);
    const y = Number(dmy[3]);
    const date = new Date(y, m - 1, d);
    return toIsoDate(date);
  }

  const parsed = Date.parse(raw);
  if (!Number.isNaN(parsed)) return toIsoDate(new Date(parsed));

  return undefined;
}

function parseBudget(text: string): number | undefined {
  const lower = text.toLowerCase();
  const k = lower.match(/(?:under|below|less than|max)\s*₹?\s*(\d+)\s*k/);
  if (k) return Number(k[1]) * 1000;

  const value = lower.match(/(?:under|below|less than|max)\s*₹?\s*(\d{3,6})/);
  if (value) return Number(value[1]);

  return undefined;
}

function parseAirlines(text: string): string[] {
  const lower = text.toLowerCase();
  const result: string[] = [];
  if (lower.includes('air india')) result.push('AI');
  if (lower.includes('indigo')) result.push('6E');
  if (lower.includes('vistara')) result.push('UK');
  if (lower.includes('spicejet')) result.push('SG');
  return result;
}

export function parseNaturalLanguageQuery(text: string): ParsedIntent {
  const lower = text.toLowerCase();
  const intent: ParsedIntent = {
    segments: [],
    airlines: [],
    confidence: 0,
    missingFields: []
  };

  if (/(multi city|multicity|multiple cities)/.test(lower)) intent.tripType = 'MULTI_CITY';
  else if (/(round trip|return|two way)/.test(lower)) intent.tripType = 'ROUND_TRIP';
  else if (/(one way|oneway)/.test(lower)) intent.tripType = 'ONE_WAY';

  if (lower.includes('non-stop') || lower.includes('non stop')) intent.stops = 'NON_STOP';
  else if (/(\b1\s*stop\b|one stop)/.test(lower)) intent.stops = 'ONE_STOP';
  else if (/(2\+\s*stops|more than 1 stop|multi stop)/.test(lower)) intent.stops = 'MULTI_STOP';

  if (lower.includes('fastest')) intent.sortBy = 'FASTEST';
  else if (lower.includes('cheapest') || lower.includes('lowest fare')) intent.sortBy = 'CHEAPEST';

  intent.budgetMax = parseBudget(text);
  intent.airlines = parseAirlines(text);

  const pax = lower.match(/(\d+)\s*(passenger|passengers|pax|people|travellers|travelers)/);
  if (pax) intent.passengers = Number(pax[1]);

  const routeMatches = [...lower.matchAll(/([a-z]{3,}|[A-Z]{3})\s+to\s+([a-z]{3,}|[A-Z]{3})(?:\s+on\s+([^,]+))?/gi)];

  if (routeMatches.length > 1 || intent.tripType === 'MULTI_CITY') {
    intent.tripType = 'MULTI_CITY';
    intent.segments = routeMatches.slice(0, 4).map((m, idx) => ({
      fromCode: resolvePlaceToCode(m[1]),
      toCode: resolvePlaceToCode(m[2]),
      date: parseDatePhrase(m[3]) ?? toIsoDate(new Date(Date.now() + (idx + 1) * 86400000))
    }));
  } else if (routeMatches.length === 1) {
    const m = routeMatches[0];
    intent.segments = [{
      fromCode: resolvePlaceToCode(m[1]),
      toCode: resolvePlaceToCode(m[2]),
      date: parseDatePhrase(m[3]) ?? parseDatePhrase(lower)
    }];
  }

  if (intent.tripType === 'ROUND_TRIP' && intent.segments.length === 1) {
    const first = intent.segments[0];
    const outbound = first.date ? new Date(first.date) : new Date();
    const ret = new Date(outbound);
    ret.setDate(outbound.getDate() + 3);
    intent.segments.push({ fromCode: first.toCode, toCode: first.fromCode, date: toIsoDate(ret) });
  }

  if (!intent.tripType) intent.tripType = 'ONE_WAY';
  if (intent.segments.length === 0) intent.segments = [{}];

  const first = intent.segments[0];
  if (!first.fromCode) intent.missingFields.push('origin');
  if (!first.toCode) intent.missingFields.push('destination');
  if (!first.date) intent.missingFields.push('date');

  let confidence = 0.2;
  if (first.fromCode) confidence += 0.3;
  if (first.toCode) confidence += 0.3;
  if (first.date) confidence += 0.2;
  if (intent.tripType) confidence += 0.05;
  if (intent.budgetMax || intent.stops || intent.airlines.length > 0) confidence += 0.05;
  intent.confidence = Math.min(confidence, 1);

  return intent;
}
