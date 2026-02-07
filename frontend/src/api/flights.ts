import { apiGet, apiPost, apiPostJson } from './client';
import type { Airline, Airport, Flight, FlightDeal, PagedResponse, SmartQueryParseResponse } from '../types/api';

type SearchParams = {
  from: string;
  to: string;
  date: string;
  page?: number;
  size?: number;
};

export function fetchAirports(query: string) {
  return apiGet<Airport[]>(`/api/v1/airports?query=${encodeURIComponent(query)}`);
}

export function fetchAllAirports() {
  return apiGet<Airport[]>('/api/v1/airports');
}

export function fetchAirlines() {
  return apiGet<Airline[]>('/api/v1/airlines');
}

export function fetchFlights(params: SearchParams) {
  const search = new URLSearchParams({
    from: params.from,
    to: params.to,
    date: params.date,
    page: String(params.page ?? 0),
    size: String(params.size ?? 100)
  });

  return apiGet<PagedResponse<Flight>>(`/api/v1/flights/search?${search.toString()}`);
}

export function trackDealClick(flightId: number) {
  return apiPost('/api/v1/deals/click', { flightId });
}

export function fetchFlightDeals(flightId: number) {
  return apiGet<FlightDeal[]>(`/api/v1/deals/${flightId}/options`);
}

export function parseSmartQueryOnBackend(query: string, defaultDate?: string) {
  return apiPostJson<SmartQueryParseResponse>('/api/v1/smart-query/parse', {
    query,
    defaultDate
  });
}
