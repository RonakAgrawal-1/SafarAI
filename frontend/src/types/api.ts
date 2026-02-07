export type Airport = {
  id: number;
  code: string;
  city: string;
  country: string;
};

export type Airline = {
  id: number;
  code: string;
  name: string;
  logoUrl: string;
};

export type Flight = {
  id: number;
  fromAirport: string;
  toAirport: string;
  departureDate: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  stopsCount: number;
  airlineCode: string;
  airlineName: string;
  airlineLogoUrl: string;
  price: number;
  bookingUrl: string;
};

export type PagedResponse<T> = {
  items: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type FlightDeal = {
  id: number;
  platformName: string;
  dealPrice: number;
  dealUrl: string;
  note: string;
};

export type SortBy = 'CHEAPEST' | 'FASTEST';
export type StopsFilter = 'NON_STOP' | 'ONE_STOP' | 'MULTI_STOP';
export type TripType = 'ONE_WAY' | 'ROUND_TRIP' | 'MULTI_CITY';

export type SmartQueryLeg = {
  fromCode: string;
  fromCity: string;
  toCode: string;
  toCity: string;
  date: string;
};

export type SmartQueryParseResponse = {
  tripType: TripType;
  passengers: number;
  legs: SmartQueryLeg[];
  returnDate: string | null;
  unresolvedPlaces: string[];
  message: string | null;
};
