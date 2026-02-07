package com.safarai.api.service;

import com.safarai.api.dto.SmartQueryLegDto;
import com.safarai.api.dto.SmartQueryParseResponse;
import com.safarai.api.entity.Airport;
import com.safarai.api.repository.AirportRepository;
import org.springframework.stereotype.Service;

import java.time.DateTimeException;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class SmartQueryService {
  private static final int MAX_PASSENGERS = 8;
  private static final int MIN_AIRPORT_SCORE = 46;
  private static final String MONTH_REGEX =
      "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";

  private static final Pattern NUMBER_PASSENGER_PATTERN = Pattern.compile(
      "\\b(\\d{1,2})\\s*(passenger|passengers|pax|people|person|travellers?|travelers?|adults?)\\b",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern WORD_PASSENGER_PATTERN = Pattern.compile(
      "\\b(one|two|three|four|five|six|seven|eight|nine)\\s*(passenger|passengers|pax|people|person|travellers?|travelers?|adults?)\\b",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern FAMILY_PATTERN = Pattern.compile("\\bfamily\\s+of\\s+(\\d{1,2})\\b", Pattern.CASE_INSENSITIVE);
  private static final Pattern RELATIVE_DATE_PATTERN = Pattern.compile("\\b(day after tomorrow|tomorrow|today)\\b", Pattern.CASE_INSENSITIVE);
  private static final Pattern NEXT_THIS_WEEKDAY_PATTERN = Pattern.compile(
      "\\b(next|this)\\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern ON_WEEKDAY_PATTERN = Pattern.compile(
      "\\bon\\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\\b",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern ISO_DATE_PATTERN = Pattern.compile("\\b(20\\d{2})-(\\d{1,2})-(\\d{1,2})\\b");
  private static final Pattern DAY_MONTH_PATTERN = Pattern.compile(
      "\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(" + MONTH_REGEX + ")(?:\\s+(\\d{2,4}))?\\b",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern MONTH_DAY_PATTERN = Pattern.compile(
      "\\b(" + MONTH_REGEX + ")\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+(\\d{2,4}))?\\b",
      Pattern.CASE_INSENSITIVE
  );
  private static final Pattern NUMERIC_DATE_PATTERN = Pattern.compile("\\b(\\d{1,2})[/-](\\d{1,2})(?:[/-](\\d{2,4}))?\\b");
  private static final Pattern ROUND_TRIP_PATTERN = Pattern.compile("\\b(return|round\\s*trip|roundtrip|2\\s*way|two\\s*way)\\b", Pattern.CASE_INSENSITIVE);
  private static final Pattern MULTI_CITY_PATTERN = Pattern.compile("\\b(multi\\s*city|multicity|multi-city)\\b", Pattern.CASE_INSENSITIVE);
  private static final Pattern CODE_TOKEN_PATTERN = Pattern.compile("\\b[a-zA-Z]{3}\\b");
  private static final Pattern PAREN_CODE_PATTERN = Pattern.compile("\\(([A-Za-z]{3})\\)\\s*$");
  private static final Pattern FROM_TO_PATTERN = Pattern.compile("\\bfrom\\s+(.+?)\\s+to\\s+(.+)", Pattern.CASE_INSENSITIVE);

  private static final Map<String, Integer> MONTH_INDEX = Map.ofEntries(
      Map.entry("jan", 0), Map.entry("january", 0),
      Map.entry("feb", 1), Map.entry("february", 1),
      Map.entry("mar", 2), Map.entry("march", 2),
      Map.entry("apr", 3), Map.entry("april", 3),
      Map.entry("may", 4),
      Map.entry("jun", 5), Map.entry("june", 5),
      Map.entry("jul", 6), Map.entry("july", 6),
      Map.entry("aug", 7), Map.entry("august", 7),
      Map.entry("sep", 8), Map.entry("sept", 8), Map.entry("september", 8),
      Map.entry("oct", 9), Map.entry("october", 9),
      Map.entry("nov", 10), Map.entry("november", 10),
      Map.entry("dec", 11), Map.entry("december", 11)
  );

  private static final Map<String, Integer> PASSENGER_WORDS = Map.ofEntries(
      Map.entry("one", 1), Map.entry("two", 2), Map.entry("three", 3), Map.entry("four", 4), Map.entry("five", 5),
      Map.entry("six", 6), Map.entry("seven", 7), Map.entry("eight", 8), Map.entry("nine", 9)
  );

  private static final Map<String, Integer> WEEKDAY_INDEX = Map.ofEntries(
      Map.entry("sunday", 0), Map.entry("monday", 1), Map.entry("tuesday", 2), Map.entry("wednesday", 3),
      Map.entry("thursday", 4), Map.entry("friday", 5), Map.entry("saturday", 6)
  );

  private static final Map<String, String> AIRPORT_ALIASES = Map.ofEntries(
      Map.entry("del", "DEL"), Map.entry("delhi", "DEL"), Map.entry("newdelhi", "DEL"), Map.entry("ncr", "DEL"),
      Map.entry("dlehi", "DEL"),
      Map.entry("bom", "BOM"), Map.entry("mumbai", "BOM"), Map.entry("bombay", "BOM"), Map.entry("mum", "BOM"),
      Map.entry("mubai", "BOM"), Map.entry("mumba", "BOM"), Map.entry("mumbi", "BOM"), Map.entry("mumabi", "BOM"),
      Map.entry("blr", "BLR"), Map.entry("bengaluru", "BLR"), Map.entry("bengalooru", "BLR"),
      Map.entry("bengluru", "BLR"), Map.entry("bangalore", "BLR"), Map.entry("banglore", "BLR"),
      Map.entry("hyd", "HYD"), Map.entry("hyderabad", "HYD"), Map.entry("hydrabad", "HYD"),
      Map.entry("maa", "MAA"), Map.entry("chennai", "MAA"), Map.entry("chenai", "MAA"), Map.entry("madras", "MAA")
  );

  private static final Set<String> PLACE_STOP_WORDS = Set.of(
      "typo", "test", "check", "please", "pls", "book", "booking", "ticket", "tickets", "flight", "flights",
      "trip", "trips", "mode", "family", "of", "for", "with", "under", "below", "less", "than", "budget",
      "cheap", "fare", "price", "current", "year", "next", "this", "return", "round", "one", "way", "two",
      "multi", "city", "passenger", "passengers", "pax", "people", "person", "traveller", "travellers", "traveler",
      "travelers", "adult", "adults", "kid", "kids", "child", "children"
  );

  private final AirportRepository airportRepository;

  public SmartQueryService(AirportRepository airportRepository) {
    this.airportRepository = airportRepository;
  }

  public SmartQueryParseResponse parse(String text, String defaultDateText) {
    String input = text == null ? "" : text.trim();
    if (input.isEmpty()) {
      return new SmartQueryParseResponse(
          "ONE_WAY",
          1,
          List.of(),
          null,
          List.of(),
          "Try: Delhi to Mumbai for 2 Dec, return, 2 passengers"
      );
    }

    List<Airport> catalog = airportRepository.findAllByOrderByCityAsc();
    if (catalog.isEmpty()) {
      return new SmartQueryParseResponse(
          "ONE_WAY",
          1,
          List.of(),
          null,
          List.of(),
          "Airport catalog is empty."
      );
    }
    Set<String> validAirportCodes = catalog.stream()
        .map((airport) -> airport.getCode().toUpperCase(Locale.ROOT))
        .collect(java.util.stream.Collectors.toSet());

    int passengers = extractPassengers(input);
    boolean explicitRoundTrip = ROUND_TRIP_PATTERN.matcher(input).find();
    boolean explicitMultiCity = MULTI_CITY_PATTERN.matcher(input).find();

    List<String> places = normalizeExtractedPlaces(extractRoutePlaces(input), catalog);

    if (places.size() < 2) {
      List<String> inferred = inferPlacesWithoutConnector(input, catalog);
      if (inferred.size() >= 2) places = inferred;
    }

    if (places.size() < 2) {
      List<String> codeTokens = extractCodeTokens(input, validAirportCodes);
      if (codeTokens.size() >= 2) places = codeTokens;
    }

    boolean collapsedDuplicateRoutes = false;
    if (!explicitMultiCity && places.size() > 2) {
      List<String> collapsed = collapseDuplicateRouteMentions(places, catalog);
      if (collapsed.size() == 2 && places.size() > 2) collapsedDuplicateRoutes = true;
      places = collapsed;
    }

    if (places.size() < 2) {
      return new SmartQueryParseResponse(
          "ONE_WAY",
          passengers,
          List.of(),
          null,
          List.of(),
          "Could not parse route. Try DEL to BOM on 2 Dec."
      );
    }

    List<DateHit> dateHits = extractDateHits(input);
    List<LocalDate> dateValues = dateHits.stream().map(DateHit::date).toList();
    LocalDate baseDate = parseDefaultDate(defaultDateText);
    if (baseDate == null) baseDate = LocalDate.now().plusDays(7);

    String tripType;
    LocalDate returnDate = null;
    List<RawLeg> rawLegs = new ArrayList<>();

    if (explicitMultiCity || places.size() > 2) {
      tripType = "MULTI_CITY";
      int legsCount = places.size() - 1;
      List<LocalDate> segmentDates = buildSegmentDates(dateValues, legsCount, baseDate);
      for (int i = 0; i < legsCount; i += 1) {
        rawLegs.add(new RawLeg(places.get(i), places.get(i + 1), segmentDates.get(i)));
      }
    } else if (explicitRoundTrip) {
      tripType = "ROUND_TRIP";
      LocalDate departureDate = dateValues.isEmpty() ? baseDate : dateValues.get(0);
      returnDate = dateValues.size() > 1 ? dateValues.get(1) : departureDate.plusDays(3);
      if (returnDate.isBefore(departureDate)) returnDate = departureDate.plusDays(3);
      rawLegs.add(new RawLeg(places.get(0), places.get(1), departureDate));
    } else {
      tripType = "ONE_WAY";
      LocalDate departureDate;
      if (dateValues.isEmpty()) {
        departureDate = baseDate;
      } else if (collapsedDuplicateRoutes) {
        departureDate = dateValues.get(dateValues.size() - 1);
      } else {
        departureDate = dateValues.get(0);
      }
      rawLegs.add(new RawLeg(places.get(0), places.get(1), departureDate));
    }

    LinkedHashSet<String> unresolved = new LinkedHashSet<>();
    List<SmartQueryLegDto> resolvedLegs = new ArrayList<>();
    for (RawLeg rawLeg : rawLegs) {
      Airport fromAirport = resolveAirport(rawLeg.from(), catalog);
      Airport toAirport = resolveAirport(rawLeg.to(), catalog);

      if (fromAirport == null) unresolved.add(rawLeg.from());
      if (toAirport == null) unresolved.add(rawLeg.to());
      if (fromAirport == null || toAirport == null) continue;

      resolvedLegs.add(
          new SmartQueryLegDto(
              fromAirport.getCode().toUpperCase(Locale.ROOT),
              fromAirport.getCity(),
              toAirport.getCode().toUpperCase(Locale.ROOT),
              toAirport.getCity(),
              rawLeg.date()
          )
      );
    }

    String message = unresolved.isEmpty() ? null : "Could not match one or more locations.";
    return new SmartQueryParseResponse(
        tripType,
        passengers,
        resolvedLegs,
        returnDate,
        List.copyOf(unresolved),
        message
    );
  }

  private int extractPassengers(String input) {
    Matcher numberMatch = NUMBER_PASSENGER_PATTERN.matcher(input);
    if (numberMatch.find()) {
      return clampPassenger(Integer.parseInt(numberMatch.group(1)));
    }

    Matcher wordMatch = WORD_PASSENGER_PATTERN.matcher(input);
    if (wordMatch.find()) {
      return clampPassenger(PASSENGER_WORDS.getOrDefault(wordMatch.group(1).toLowerCase(Locale.ROOT), 1));
    }

    if (Pattern.compile("\\bcouple\\b", Pattern.CASE_INSENSITIVE).matcher(input).find()) return 2;

    Matcher familyMatch = FAMILY_PATTERN.matcher(input);
    if (familyMatch.find()) {
      return clampPassenger(Integer.parseInt(familyMatch.group(1)));
    }

    return 1;
  }

  private List<DateHit> extractDateHits(String input) {
    List<DateHit> hits = new ArrayList<>();
    Set<String> seen = new HashSet<>();
    LocalDate today = LocalDate.now();

    Matcher relativeMatcher = RELATIVE_DATE_PATTERN.matcher(input);
    while (relativeMatcher.find()) {
      String term = relativeMatcher.group(1).toLowerCase(Locale.ROOT);
      int offset = switch (term) {
        case "today" -> 0;
        case "tomorrow" -> 1;
        default -> 2;
      };
      pushDateHit(hits, seen, today.plusDays(offset), relativeMatcher.start());
    }

    Matcher nextThisMatcher = NEXT_THIS_WEEKDAY_PATTERN.matcher(input);
    while (nextThisMatcher.find()) {
      String mode = nextThisMatcher.group(1).toLowerCase(Locale.ROOT);
      String weekday = nextThisMatcher.group(2);
      pushDateHit(hits, seen, createDateFromWeekday(weekday, mode), nextThisMatcher.start());
    }

    Matcher onWeekdayMatcher = ON_WEEKDAY_PATTERN.matcher(input);
    while (onWeekdayMatcher.find()) {
      String weekday = onWeekdayMatcher.group(1);
      pushDateHit(hits, seen, createDateFromWeekday(weekday, "on"), onWeekdayMatcher.start());
    }

    Matcher isoMatcher = ISO_DATE_PATTERN.matcher(input);
    while (isoMatcher.find()) {
      Integer year = parseIntSafe(isoMatcher.group(1));
      Integer month = parseIntSafe(isoMatcher.group(2));
      Integer day = parseIntSafe(isoMatcher.group(3));
      if (year == null || month == null || day == null) continue;
      pushDateHit(hits, seen, createDateFromNumeric(day, month, year), isoMatcher.start());
    }

    Matcher dayMonthMatcher = DAY_MONTH_PATTERN.matcher(input);
    while (dayMonthMatcher.find()) {
      Integer day = parseIntSafe(dayMonthMatcher.group(1));
      String monthName = dayMonthMatcher.group(2);
      Integer year = parseIntSafe(dayMonthMatcher.group(3));
      if (day == null || monthName == null) continue;
      pushDateHit(hits, seen, createDateFromParts(day, monthName, year), dayMonthMatcher.start());
    }

    Matcher monthDayMatcher = MONTH_DAY_PATTERN.matcher(input);
    while (monthDayMatcher.find()) {
      String monthName = monthDayMatcher.group(1);
      Integer day = parseIntSafe(monthDayMatcher.group(2));
      Integer year = parseIntSafe(monthDayMatcher.group(3));
      if (day == null || monthName == null) continue;
      pushDateHit(hits, seen, createDateFromParts(day, monthName, year), monthDayMatcher.start());
    }

    Matcher numericMatcher = NUMERIC_DATE_PATTERN.matcher(input);
    while (numericMatcher.find()) {
      if (hasIsoPrefix(input, numericMatcher.start())) continue;
      Integer day = parseIntSafe(numericMatcher.group(1));
      Integer month = parseIntSafe(numericMatcher.group(2));
      Integer year = parseIntSafe(numericMatcher.group(3));
      if (day == null || month == null) continue;
      pushDateHit(hits, seen, createDateFromNumeric(day, month, year), numericMatcher.start());
    }

    hits.sort(Comparator.comparingInt(DateHit::index));
    return hits;
  }

  private void pushDateHit(List<DateHit> hits, Set<String> seen, LocalDate date, int index) {
    if (date == null || index < 0) return;
    String key = date + "-" + index;
    if (!seen.add(key)) return;
    hits.add(new DateHit(date, index));
  }

  private LocalDate createDateFromWeekday(String weekday, String mode) {
    Integer target = WEEKDAY_INDEX.get(weekday.toLowerCase(Locale.ROOT));
    if (target == null) return null;

    LocalDate today = LocalDate.now();
    int day = dayOfWeekIndex(today.getDayOfWeek());
    int delta = target - day;

    if ("next".equals(mode)) {
      if (delta <= 0) delta += 7;
    } else if ("this".equals(mode)) {
      if (delta < 0) delta += 7;
    } else {
      if (delta <= 0) delta += 7;
    }

    return today.plusDays(delta);
  }

  private LocalDate createDateFromParts(int day, String monthName, Integer year) {
    Integer month = MONTH_INDEX.get(monthName.toLowerCase(Locale.ROOT));
    if (month == null) return null;

    LocalDate today = LocalDate.now();
    int candidateYear = year == null ? today.getYear() : toYear(year);
    LocalDate candidate = createLocalDate(candidateYear, month + 1, day);
    if (candidate == null) return null;

    if (year != null) return candidate;
    if (!candidate.isBefore(today)) return candidate;

    return createLocalDate(candidateYear + 1, month + 1, day);
  }

  private LocalDate createDateFromNumeric(int day, int monthOneBased, Integer year) {
    if (monthOneBased < 1 || monthOneBased > 12 || day < 1 || day > 31) return null;

    LocalDate today = LocalDate.now();
    int candidateYear = year == null ? today.getYear() : toYear(year);
    LocalDate candidate = createLocalDate(candidateYear, monthOneBased, day);
    if (candidate == null) return null;

    if (year != null) return candidate;
    if (!candidate.isBefore(today)) return candidate;

    return createLocalDate(candidateYear + 1, monthOneBased, day);
  }

  private List<String> extractRoutePlaces(String input) {
    String stripped = input;
    stripped = RELATIVE_DATE_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = NEXT_THIS_WEEKDAY_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = ON_WEEKDAY_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = ISO_DATE_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = DAY_MONTH_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = MONTH_DAY_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = NUMERIC_DATE_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = stripped.replaceAll("\\s*(->|=>|>|-)\\s*", " to ");
    stripped = stripped.replaceAll("(?i)\\band then\\b", " to ");
    stripped = stripped.replaceAll("(?i)\\bthen\\b", " to ");
    stripped = stripped.replaceAll("(?i)\\bvia\\b", " to ");
    stripped = stripped.replace(',', ' ');
    stripped = stripped.replaceAll("\\s+", " ").trim();

    Matcher fromMatcher = FROM_TO_PATTERN.matcher(stripped);
    if (fromMatcher.find()) {
      String chain = fromMatcher.group(1) + " to " + fromMatcher.group(2);
      return splitRouteChain(chain);
    }

    return splitRouteChain(stripped);
  }

  private List<String> normalizeExtractedPlaces(List<String> rawPlaces, List<Airport> catalog) {
    List<String> normalized = new ArrayList<>();
    for (String part : rawPlaces) {
      String cleaned = sanitizePlaceText(part);
      if (cleaned.isBlank()) continue;

      Airport direct = resolveAirport(cleaned, catalog);
      if (direct != null) {
        normalized.add(cleaned);
        continue;
      }

      if (cleaned.contains(" ")) {
        List<String> split = inferPlacesWithoutConnector(cleaned, catalog);
        if (split.size() >= 2) {
          normalized.addAll(split);
          continue;
        }
      }

      normalized.add(cleaned);
    }
    return dedupeConsecutive(normalized);
  }

  private List<String> splitRouteChain(String chain) {
    String[] parts = chain.split("(?i)\\bto\\b");
    List<String> cleaned = new ArrayList<>();
    for (String part : parts) {
      String value = cleanPlaceToken(part);
      if (!value.isBlank()) cleaned.add(value);
    }
    return dedupeConsecutive(cleaned);
  }

  private String cleanPlaceToken(String value) {
    return value
        .replaceAll("(?i)\\b(from|to|for|on|then|via|return|round\\s*trip|roundtrip|one\\s*way|one-way|two\\s*way|2\\s*way|multi\\s*city|multicity|multi-city)\\b", " ")
        .replaceAll("(?i)\\b(passenger|passengers|pax|people|person|travellers?|travelers?|adults?)\\b", " ")
        .replaceAll("(?i)\\bfamily\\s+of(?:\\s+\\d+)?\\b", " ")
        .replaceAll("(?i)\\b(typo|test|check|please|pls|book|booking|ticket|tickets|flight|flights|trip|trips|mode)\\b", " ")
        .replaceAll("(?i)\\b(under|below|less|than|budget|cheap|fare|price|current|year|next|this)\\b", " ")
        .replaceAll("(?i)\\b(rs|inr)\\b", " ")
        .replaceAll("\\b\\d+(k)?\\b", " ")
        .replace('(', ' ')
        .replace(')', ' ')
        .replaceAll("\\s+", " ")
        .trim();
  }

  private String sanitizePlaceText(String value) {
    String sanitized = value
        .replaceAll("(?i)\\bfamily\\s+of(?:\\s+\\d+)?\\b", " ")
        .replaceAll("[^a-zA-Z0-9\\s]", " ");

    String[] tokens = sanitized.split("\\s+");
    List<String> cleaned = new ArrayList<>();
    for (String token : tokens) {
      String t = token.trim();
      if (t.isBlank()) continue;
      String normalized = normalizeLookup(t);
      if (normalized.isBlank()) continue;
      if (normalized.matches("^\\d+(k)?$")) continue;
      if (PLACE_STOP_WORDS.contains(normalized)) continue;
      cleaned.add(t);
    }
    return String.join(" ", cleaned).trim();
  }

  private List<String> extractCodeTokens(String input, Set<String> validAirportCodes) {
    List<String> tokens = new ArrayList<>();
    Matcher matcher = CODE_TOKEN_PATTERN.matcher(input);
    while (matcher.find()) {
      String raw = matcher.group();
      String normalized = raw.toLowerCase(Locale.ROOT);
      String aliasCode = AIRPORT_ALIASES.get(normalized);
      if (aliasCode != null) {
        if (validAirportCodes.contains(aliasCode)) tokens.add(aliasCode);
      } else if (raw.equals(raw.toUpperCase(Locale.ROOT))) {
        String upper = raw.toUpperCase(Locale.ROOT);
        if (validAirportCodes.contains(upper)) tokens.add(upper);
      }
    }
    return dedupeConsecutive(tokens);
  }

  private List<String> inferPlacesWithoutConnector(String input, List<Airport> catalog) {
    String stripped = stripDatesAndRouteNoise(input);
    String sanitized = sanitizePlaceText(stripped);
    if (sanitized.isBlank()) return List.of();

    String[] tokens = sanitized.split("\\s+");
    if (tokens.length < 2) return List.of();

    List<String> tokenList = List.of(tokens);
    List<String> sequence = new ArrayList<>();
    int index = 0;
    while (index < tokenList.size()) {
      String bestMatch = null;
      int bestLen = 0;

      for (int len = Math.min(3, tokenList.size() - index); len >= 1; len -= 1) {
        String candidate = String.join(" ", tokenList.subList(index, index + len));
        candidate = sanitizePlaceText(candidate);
        if (candidate.isBlank()) continue;
        if (len > 1 && isLikelyMergedPlaces(candidate, catalog)) continue;
        Airport airport = resolveAirport(candidate, catalog);
        if (airport != null) {
          bestMatch = candidate;
          bestLen = len;
          break;
        }
      }

      if (bestMatch == null) {
        index += 1;
        continue;
      }

      sequence.add(bestMatch);
      index += bestLen;
    }

    sequence = dedupeConsecutive(sequence);
    if (sequence.size() >= 2) return sequence;

    for (int split = 1; split < tokens.length; split += 1) {
      String left = String.join(" ", tokenList.subList(0, split));
      String right = String.join(" ", tokenList.subList(split, tokenList.size()));
      left = sanitizePlaceText(left);
      right = sanitizePlaceText(right);
      if (left.isBlank() || right.isBlank()) continue;

      Airport from = resolveAirport(left, catalog);
      Airport to = resolveAirport(right, catalog);
      if (from != null && to != null) return List.of(left, right);
    }

    return List.of();
  }

  private boolean isLikelyMergedPlaces(String candidate, List<Airport> catalog) {
    String[] tokens = candidate.split("\\s+");
    if (tokens.length < 2) return false;

    List<String> tokenList = List.of(tokens);
    for (int split = 1; split < tokenList.size(); split += 1) {
      String left = sanitizePlaceText(String.join(" ", tokenList.subList(0, split)));
      String right = sanitizePlaceText(String.join(" ", tokenList.subList(split, tokenList.size())));
      if (left.isBlank() || right.isBlank()) continue;

      Airport leftAirport = resolveAirport(left, catalog);
      Airport rightAirport = resolveAirport(right, catalog);
      if (leftAirport != null && rightAirport != null) return true;
    }
    return false;
  }

  private String stripDatesAndRouteNoise(String input) {
    String stripped = input;
    stripped = RELATIVE_DATE_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = NEXT_THIS_WEEKDAY_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = ON_WEEKDAY_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = ISO_DATE_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = DAY_MONTH_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = MONTH_DAY_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = NUMERIC_DATE_PATTERN.matcher(stripped).replaceAll(" ");
    stripped = stripped.replaceAll("(?i)\\b(return|round\\s*trip|roundtrip|one\\s*way|two\\s*way|multi\\s*city|multicity|multi-city)\\b", " ");
    return stripped.replaceAll("\\s+", " ").trim();
  }

  private List<String> dedupeConsecutive(List<String> parts) {
    List<String> out = new ArrayList<>();
    String previous = null;
    for (String part : parts) {
      String normalized = normalizeLookup(part);
      if (normalized.isBlank()) continue;
      if (previous != null && previous.equals(normalized)) continue;
      out.add(part);
      previous = normalized;
    }
    return out;
  }

  private List<String> collapseDuplicateRouteMentions(List<String> places, List<Airport> catalog) {
    List<Airport> resolved = new ArrayList<>();
    for (String place : places) {
      Airport airport = resolveAirport(place, catalog);
      if (airport == null) return places;
      resolved.add(airport);
    }

    List<String> codes = resolved.stream()
        .map((airport) -> airport.getCode().toUpperCase(Locale.ROOT))
        .toList();
    List<String> compactCodes = new ArrayList<>();
    for (String code : codes) {
      if (compactCodes.isEmpty() || !compactCodes.get(compactCodes.size() - 1).equals(code)) {
        compactCodes.add(code);
      }
    }

    if (compactCodes.size() == 2) {
      Airport from = resolvedByCode(compactCodes.get(0), catalog);
      Airport to = resolvedByCode(compactCodes.get(1), catalog);
      if (from != null && to != null) return List.of(from.getCity(), to.getCity());
    }

    if (codes.size() >= 4 && isAlternatingTwoCodes(codes)) {
      Airport from = resolvedByCode(codes.get(0), catalog);
      Airport to = resolvedByCode(codes.get(1), catalog);
      if (from != null && to != null) return List.of(from.getCity(), to.getCity());
    }

    return places;
  }

  private boolean isAlternatingTwoCodes(List<String> codes) {
    if (codes.size() < 4) return false;
    String first = codes.get(0);
    String second = codes.get(1);
    if (first.equals(second)) return false;
    for (int i = 0; i < codes.size(); i += 1) {
      String expected = (i % 2 == 0) ? first : second;
      if (!expected.equals(codes.get(i))) return false;
    }
    return true;
  }

  private Airport resolvedByCode(String code, List<Airport> catalog) {
    for (Airport airport : catalog) {
      if (airport.getCode().equalsIgnoreCase(code)) return airport;
    }
    return null;
  }

  private List<LocalDate> buildSegmentDates(List<LocalDate> dates, int count, LocalDate baseDate) {
    List<LocalDate> out = new ArrayList<>();
    LocalDate firstDate = dates.isEmpty() ? baseDate : dates.get(0);
    for (int i = 0; i < count; i += 1) {
      if (i < dates.size()) {
        out.add(dates.get(i));
      } else if (i == 0) {
        out.add(firstDate);
      } else {
        out.add(out.get(i - 1).plusDays(2));
      }
    }
    return out;
  }

  private Airport resolveAirport(String query, List<Airport> catalog) {
    String cleaned = query == null ? "" : query.trim();
    if (cleaned.isBlank()) return null;

    String sanitized = sanitizePlaceText(cleaned);
    String cleanedNormalized = normalizeLookup(cleaned);
    String sanitizedNormalized = normalizeLookup(sanitized);

    Map<String, Airport> byCode = new HashMap<>();
    for (Airport airport : catalog) {
      byCode.put(airport.getCode().toUpperCase(Locale.ROOT), airport);
    }

    String directAlias = AIRPORT_ALIASES.getOrDefault(sanitizedNormalized, AIRPORT_ALIASES.get(cleanedNormalized));
    if (directAlias != null) {
      Airport aliasAirport = byCode.get(directAlias);
      if (aliasAirport != null) return aliasAirport;
    }

    String explicitCode = extractCode(cleaned);
    if (explicitCode != null) {
      Airport explicitAirport = byCode.get(explicitCode);
      if (explicitAirport != null) return explicitAirport;
    }

    List<String> variants = new ArrayList<>();
    addVariant(variants, sanitized);
    addVariant(variants, cleaned);
    addVariantExpansions(variants, sanitized);
    addVariantExpansions(variants, cleaned);

    Airport best = null;
    double bestScore = 0;
    for (String variant : variants) {
      String aliasCode = AIRPORT_ALIASES.get(normalizeLookup(variant));
      if (aliasCode != null) {
        Airport aliasAirport = byCode.get(aliasCode);
        if (aliasAirport != null) return aliasAirport;
      }

      for (Airport airport : catalog) {
        double score = airportScore(variant, airport);
        if (score > bestScore) {
          bestScore = score;
          best = airport;
        }
      }
    }

    if (best == null || bestScore < MIN_AIRPORT_SCORE) return null;

    // Guardrail: reject weak fuzzy guesses for unknown long place names.
    String fullQuery = normalizeLookup(sanitized.isBlank() ? cleaned : sanitized);
    String cityNorm = normalizeLookup(best.getCity());
    String codeNorm = best.getCode().toLowerCase(Locale.ROOT);
    double fullSimilarity = Math.max(similarityScore(fullQuery, cityNorm), similarityScore(fullQuery, codeNorm));
    boolean structuralMatch =
        cityNorm.startsWith(fullQuery) || cityNorm.contains(fullQuery) || fullQuery.contains(cityNorm) || fullQuery.equals(codeNorm);
    if (fullQuery.length() >= 5 && !structuralMatch && fullSimilarity < 0.55) return null;

    return best;
  }

  private void addVariantExpansions(List<String> variants, String variant) {
    if (variant == null || variant.isBlank()) return;

    addVariant(variants, variant);
    String[] words = variant.split("\\s+");
    if (words.length > 0) addVariant(variants, words[0]);
    if (words.length > 1) addVariant(variants, words[0] + " " + words[1]);
    if (words.length > 0) addVariant(variants, words[words.length - 1]);
    for (String word : words) addVariant(variants, word);

    String normalized = normalizeLookup(variant);
    if (normalized.length() >= 3) addVariant(variants, normalized.substring(0, 3));
    if (normalized.length() >= 4) addVariant(variants, normalized.substring(0, 4));

    String aliasCode = AIRPORT_ALIASES.get(normalized);
    if (aliasCode != null) addVariant(variants, aliasCode);
  }

  private void addVariant(List<String> variants, String value) {
    if (value == null) return;
    String trimmed = value.trim();
    if (trimmed.isBlank()) return;
    String normalized = normalizeLookup(trimmed);
    if (normalized.isBlank()) return;
    for (String existing : variants) {
      if (normalizeLookup(existing).equals(normalized)) return;
    }
    variants.add(trimmed);
  }

  private double airportScore(String query, Airport airport) {
    String q = normalizeLookup(query);
    if (q.isBlank()) return 0;

    String code = airport.getCode().toLowerCase(Locale.ROOT);
    String city = normalizeLookup(airport.getCity());
    double score = 0;

    if (q.equals(code)) score = 130;
    if (q.equals(city)) score = Math.max(score, 124);
    if (city.startsWith(q)) score = Math.max(score, 110);
    if (code.startsWith(q)) score = Math.max(score, 103);
    if (city.contains(q)) score = Math.max(score, 94);
    if (q.contains(code)) score = Math.max(score, 84);

    double citySimilarity = similarityScore(q, city);
    double codeSimilarity = similarityScore(q, code);
    return Math.max(score, Math.max(citySimilarity * 85, codeSimilarity * 76));
  }

  private double similarityScore(String left, String right) {
    if (left.equals(right)) return 1;
    if (left.isEmpty() || right.isEmpty()) return 0;

    int distance = levenshtein(left, right);
    int maxLength = Math.max(left.length(), right.length());
    if (maxLength == 0) return 1;
    return 1 - ((double) distance / maxLength);
  }

  private int levenshtein(String left, String right) {
    if (left.equals(right)) return 0;
    if (left.isEmpty()) return right.length();
    if (right.isEmpty()) return left.length();

    int[] previous = new int[right.length() + 1];
    int[] current = new int[right.length() + 1];
    for (int i = 0; i <= right.length(); i += 1) previous[i] = i;

    for (int i = 1; i <= left.length(); i += 1) {
      current[0] = i;
      for (int j = 1; j <= right.length(); j += 1) {
        int cost = left.charAt(i - 1) == right.charAt(j - 1) ? 0 : 1;
        current[j] = Math.min(
            Math.min(previous[j] + 1, current[j - 1] + 1),
            previous[j - 1] + cost
        );
      }

      int[] temp = previous;
      previous = current;
      current = temp;
    }
    return previous[right.length()];
  }

  private String extractCode(String input) {
    Matcher withParentheses = PAREN_CODE_PATTERN.matcher(input);
    if (withParentheses.find()) return withParentheses.group(1).toUpperCase(Locale.ROOT);

    String trimmed = input.trim();
    if (trimmed.matches("^[A-Za-z]{3}$")) return trimmed.toUpperCase(Locale.ROOT);
    return null;
  }

  private LocalDate parseDefaultDate(String defaultDateText) {
    if (defaultDateText == null || defaultDateText.isBlank()) return null;
    try {
      return LocalDate.parse(defaultDateText.trim());
    } catch (DateTimeParseException ex) {
      return null;
    }
  }

  private boolean hasIsoPrefix(String input, int index) {
    int start = Math.max(0, index - 5);
    String prefix = input.substring(start, index);
    return prefix.matches("\\d{4}-");
  }

  private int dayOfWeekIndex(DayOfWeek dayOfWeek) {
    return dayOfWeek.getValue() % 7;
  }

  private int toYear(int value) {
    if (value >= 1000) return value;
    return 2000 + value;
  }

  private LocalDate createLocalDate(int year, int month, int day) {
    try {
      return LocalDate.of(year, month, day);
    } catch (DateTimeException ex) {
      return null;
    }
  }

  private Integer parseIntSafe(String value) {
    if (value == null || value.isBlank()) return null;
    try {
      return Integer.parseInt(value);
    } catch (NumberFormatException ex) {
      return null;
    }
  }

  private int clampPassenger(int value) {
    if (value < 1) return 1;
    return Math.min(value, MAX_PASSENGERS);
  }

  private String normalizeLookup(String value) {
    return value.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
  }

  private record DateHit(LocalDate date, int index) {}

  private record RawLeg(String from, String to, LocalDate date) {}
}
