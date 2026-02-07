CREATE TABLE IF NOT EXISTS airports (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(8) UNIQUE NOT NULL,
  city VARCHAR(120) NOT NULL,
  country VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS airlines (
  id BIGSERIAL PRIMARY KEY,
  code VARCHAR(8) UNIQUE NOT NULL,
  name VARCHAR(120) NOT NULL,
  logo_url VARCHAR(1024) NOT NULL
);

CREATE TABLE IF NOT EXISTS flights (
  id BIGSERIAL PRIMARY KEY,
  from_airport BIGINT NOT NULL REFERENCES airports(id),
  to_airport BIGINT NOT NULL REFERENCES airports(id),
  departure_date DATE NOT NULL,
  departure_time TIME NOT NULL,
  arrival_time TIME NOT NULL,
  duration_minutes INT NOT NULL,
  stops_count INT NOT NULL,
  airline_id BIGINT NOT NULL REFERENCES airlines(id),
  price NUMERIC(10,2) NOT NULL,
  booking_url VARCHAR(1024) NOT NULL
);

CREATE TABLE IF NOT EXISTS deal_clicks (
  id BIGSERIAL PRIMARY KEY,
  flight_id BIGINT NOT NULL REFERENCES flights(id),
  clicked_at TIMESTAMP WITH TIME ZONE NOT NULL,
  user_agent TEXT
);

CREATE TABLE IF NOT EXISTS flight_deals (
  id BIGSERIAL PRIMARY KEY,
  flight_id BIGINT NOT NULL REFERENCES flights(id) ON DELETE CASCADE,
  platform_name VARCHAR(120) NOT NULL,
  deal_price NUMERIC(10,2) NOT NULL,
  deal_url VARCHAR(1024) NOT NULL,
  note VARCHAR(255)
);

CREATE INDEX IF NOT EXISTS idx_flights_route_date ON flights(from_airport, to_airport, departure_date);
CREATE INDEX IF NOT EXISTS idx_flights_stops ON flights(stops_count);
CREATE INDEX IF NOT EXISTS idx_flights_airline ON flights(airline_id);
CREATE INDEX IF NOT EXISTS idx_flights_price ON flights(price);
CREATE INDEX IF NOT EXISTS idx_flight_deals_flight_id ON flight_deals(flight_id);
CREATE INDEX IF NOT EXISTS idx_flight_deals_price ON flight_deals(deal_price);
