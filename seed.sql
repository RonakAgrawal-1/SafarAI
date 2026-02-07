TRUNCATE TABLE deal_clicks, flight_deals, flights RESTART IDENTITY;

INSERT INTO airports (code, city, country) VALUES
('DEL', 'Delhi', 'India'),
('BOM', 'Mumbai', 'India'),
('BLR', 'Bengaluru', 'India'),
('HYD', 'Hyderabad', 'India'),
('MAA', 'Chennai', 'India'),
('CCU', 'Kolkata', 'India'),
('AMD', 'Ahmedabad', 'India'),
('GOI', 'Goa', 'India'),
('PNQ', 'Pune', 'India'),
('COK', 'Kochi', 'India'),
('LKO', 'Lucknow', 'India'),
('PAT', 'Patna', 'India'),
('GAU', 'Guwahati', 'India'),
('IXC', 'Chandigarh', 'India'),
('JAI', 'Jaipur', 'India'),
('TRV', 'Thiruvananthapuram', 'India'),
('NAG', 'Nagpur', 'India'),
('BBI', 'Bhubaneswar', 'India'),
('IDR', 'Indore', 'India'),
('SXR', 'Srinagar', 'India'),
('VNS', 'Varanasi', 'India'),
('RPR', 'Raipur', 'India'),
('ATQ', 'Amritsar', 'India'),
('IMF', 'Imphal', 'India'),
('BHO', 'Bhopal', 'India'),
('VTZ', 'Visakhapatnam', 'India'),
('CJB', 'Coimbatore', 'India'),
('JDH', 'Jodhpur', 'India')
ON CONFLICT (code) DO UPDATE
SET city = EXCLUDED.city,
    country = EXCLUDED.country;

INSERT INTO airlines (code, name, logo_url) VALUES
('AI', 'Air India', 'https://logo.clearbit.com/airindia.com'),
('6E', 'IndiGo', 'https://logo.clearbit.com/goindigo.in'),
('UK', 'Vistara', 'https://logo.clearbit.com/airvistara.com'),
('SG', 'SpiceJet', 'https://logo.clearbit.com/spicejet.com'),
('QP', 'Akasa Air', 'https://logo.clearbit.com/akasaair.com'),
('IX', 'Air India Express', 'https://logo.clearbit.com/airindiaexpress.com'),
('I5', 'AIX Connect', 'https://logo.clearbit.com/aixconnect.com')
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    logo_url = EXCLUDED.logo_url;

WITH route_templates(from_code, to_code, base_duration, base_price) AS (
  VALUES
    ('DEL','BOM',130,4200.00),
    ('DEL','BLR',165,4800.00),
    ('DEL','HYD',145,4300.00),
    ('DEL','MAA',170,5000.00),
    ('DEL','CCU',130,4100.00),
    ('DEL','AMD',95,3200.00),
    ('DEL','GOI',150,4500.00),
    ('DEL','PNQ',120,3400.00),
    ('DEL','COK',195,5200.00),
    ('DEL','LKO',75,2800.00),
    ('DEL','JAI',70,2600.00),
    ('DEL','PAT',90,3000.00),
    ('DEL','GAU',150,4700.00),
    ('DEL','IXC',60,2500.00),
    ('DEL','ATQ',70,2600.00),
    ('DEL','SXR',85,3300.00),
    ('DEL','BBI',130,4200.00),
    ('DEL','VNS',80,2900.00),
    ('DEL','NAG',105,3500.00),
    ('DEL','IDR',95,3100.00),
    ('DEL','BHO',95,3050.00),
    ('DEL','VTZ',145,4500.00),
    ('DEL','TRV',205,5600.00),
    ('DEL','IMF',175,5400.00),
    ('DEL','CJB',185,5200.00),

    ('BOM','BLR',110,3500.00),
    ('BOM','HYD',95,3300.00),
    ('BOM','MAA',125,3600.00),
    ('BOM','CCU',160,4600.00),
    ('BOM','GOI',75,2700.00),
    ('BOM','COK',105,3400.00),
    ('BOM','PNQ',55,2200.00),
    ('BOM','AMD',80,2900.00),
    ('BOM','NAG',95,3200.00),
    ('BOM','IDR',75,2800.00),
    ('BOM','BBI',135,4300.00),
    ('BOM','VTZ',130,4100.00),

    ('BLR','HYD',75,2800.00),
    ('BLR','MAA',65,2600.00),
    ('BLR','CCU',150,4200.00),
    ('BLR','COK',70,2900.00),
    ('BLR','GOI',75,2700.00),
    ('BLR','PNQ',90,3000.00),
    ('BLR','VTZ',95,3200.00),
    ('BLR','TRV',80,3000.00),
    ('BLR','CJB',60,2500.00),
    ('BLR','NAG',110,3400.00),

    ('MAA','HYD',80,3000.00),
    ('MAA','CCU',135,3800.00),
    ('MAA','COK',80,2900.00),
    ('MAA','VTZ',80,3000.00),
    ('MAA','TRV',75,2800.00),
    ('MAA','CJB',60,2400.00),
    ('MAA','BBI',110,3400.00)
),
directed_routes(from_code, to_code, base_duration, base_price) AS (
  SELECT from_code, to_code, base_duration, base_price
  FROM route_templates
  UNION ALL
  SELECT
    to_code,
    from_code,
    base_duration + CASE WHEN base_duration > 140 THEN 10 ELSE 5 END,
    base_price + 120
  FROM route_templates
),
date_spine AS (
  SELECT generate_series(CURRENT_DATE, CURRENT_DATE + INTERVAL '180 day', INTERVAL '1 day')::date AS departure_date
),
slots(slot) AS (
  VALUES (0), (1), (2), (3), (4), (5)
),
airline_pool AS (
  SELECT id, code, row_number() OVER (ORDER BY code) AS rn
  FROM airlines
),
airline_meta AS (
  SELECT COUNT(*)::bigint AS cnt
  FROM airline_pool
),
seeded AS (
  SELECT
    r.from_code,
    r.to_code,
    d.departure_date,
    s.slot,
    r.base_duration,
    r.base_price,
    ABS((('x' || SUBSTRING(MD5(CONCAT(r.from_code, r.to_code, d.departure_date::text, s.slot::text)), 1, 8))::bit(32)::int)::bigint) AS seed_abs
  FROM directed_routes r
  CROSS JOIN date_spine d
  CROSS JOIN slots s
),
prepared AS (
  SELECT
    s.*,
    ((s.seed_abs % am.cnt) + 1)::int AS airline_rn,
    CASE s.slot
      WHEN 0 THEN 0
      WHEN 1 THEN 1
      WHEN 2 THEN 2
      WHEN 3 THEN 0
      WHEN 4 THEN 1
      ELSE 0
    END AS stops_count,
    (
      s.base_duration
      + CASE
          WHEN s.slot = 0 THEN (s.seed_abs % 21)::int
          WHEN s.slot = 1 THEN (70 + (s.seed_abs % 71))::int
          WHEN s.slot = 2 THEN (160 + (s.seed_abs % 101))::int
          WHEN s.slot = 3 THEN (25 + (s.seed_abs % 31))::int
          WHEN s.slot = 4 THEN (90 + (s.seed_abs % 81))::int
          ELSE (35 + (s.seed_abs % 36))::int
        END
    ) AS duration_minutes,
    (
      CASE s.slot
        WHEN 0 THEN 360
        WHEN 1 THEN 720
        WHEN 2 THEN 1080
        WHEN 3 THEN 1320
        WHEN 4 THEN 540
        ELSE 900
      END
      + ((s.seed_abs % 61)::int - 30)
    ) AS departure_minutes
  FROM seeded s
  CROSS JOIN airline_meta am
)
INSERT INTO flights (
  from_airport,
  to_airport,
  departure_date,
  departure_time,
  arrival_time,
  duration_minutes,
  stops_count,
  airline_id,
  price,
  booking_url
)
SELECT
  a_from.id,
  a_to.id,
  p.departure_date,
  make_time(((p.departure_minutes / 60) % 24)::int, (p.departure_minutes % 60)::int, 0),
  (make_time(((p.departure_minutes / 60) % 24)::int, (p.departure_minutes % 60)::int, 0) + make_interval(mins => p.duration_minutes))::time,
  p.duration_minutes,
  p.stops_count,
  ap.id,
  ROUND(
    GREATEST(
      1800,
      p.base_price
      + CASE WHEN EXTRACT(ISODOW FROM p.departure_date) IN (5, 6, 7) THEN 450 ELSE 0 END
      + CASE p.stops_count WHEN 0 THEN 340 WHEN 1 THEN -140 ELSE -380 END
      + CASE p.slot
          WHEN 3 THEN -60
          WHEN 4 THEN 140
          WHEN 5 THEN 60
          ELSE 0
        END
      + CASE ap.code
          WHEN 'AI' THEN 420
          WHEN 'UK' THEN 520
          WHEN 'QP' THEN 180
          WHEN '6E' THEN 60
          WHEN 'SG' THEN -80
          WHEN 'IX' THEN -120
          WHEN 'I5' THEN -160
          ELSE 0
        END
      + ((p.seed_abs % 801)::int - 400)
    )::numeric,
    2
  ) AS price,
  CASE ap.code
    WHEN 'AI' THEN 'https://www.airindia.com/in/en/book-flights.html'
    WHEN '6E' THEN 'https://www.goindigo.in/booking.html'
    WHEN 'UK' THEN 'https://www.airvistara.com/in/en'
    WHEN 'SG' THEN 'https://www.spicejet.com/'
    WHEN 'QP' THEN 'https://www.akasaair.com/'
    WHEN 'IX' THEN 'https://www.airindiaexpress.com/'
    WHEN 'I5' THEN 'https://www.aixconnect.com/'
    ELSE 'https://www.google.com/travel/flights'
  END AS booking_url
FROM prepared p
JOIN airports a_from ON a_from.code = p.from_code
JOIN airports a_to ON a_to.code = p.to_code
JOIN airline_pool ap ON ap.rn = p.airline_rn;

INSERT INTO flight_deals (flight_id, platform_name, deal_price, deal_url, note)
SELECT f.id, 'Airline Direct', ROUND(f.price::numeric, 2), f.booking_url, NULL
FROM flights f
UNION ALL
SELECT f.id, 'ixigo', ROUND(GREATEST(1500, f.price + CASE WHEN MOD(f.id, 7) = 0 THEN -120 ELSE 55 END + MOD(f.id, 19))::numeric, 2), 'https://www.ixigo.com/flights', NULL
FROM flights f
UNION ALL
SELECT f.id, 'Cleartrip', ROUND(GREATEST(1500, f.price + CASE WHEN MOD(f.id, 11) = 0 THEN -90 ELSE 85 END + MOD(f.id, 23))::numeric, 2), 'https://www.cleartrip.com/flights', NULL
FROM flights f
UNION ALL
SELECT f.id, 'MakeMyTrip', ROUND(GREATEST(1500, f.price + CASE WHEN MOD(f.id, 13) = 0 THEN -75 ELSE 125 END + MOD(f.id, 29))::numeric, 2), 'https://www.makemytrip.com/flights/', NULL
FROM flights f
UNION ALL
SELECT f.id, 'Yatra', ROUND(GREATEST(1500, f.price + CASE WHEN MOD(f.id, 17) = 0 THEN -60 ELSE 155 END + MOD(f.id, 31))::numeric, 2), 'https://www.yatra.com/flights', NULL
FROM flights f
UNION ALL
SELECT f.id, 'EaseMyTrip', ROUND(GREATEST(1500, f.price + CASE WHEN MOD(f.id, 5) = 0 THEN -50 ELSE 95 END + MOD(f.id, 37))::numeric, 2), 'https://www.easemytrip.com/flights.html', NULL
FROM flights f;
