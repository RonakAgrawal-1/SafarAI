package com.safarai.api.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

public record FlightDto(
  Long id,
  String fromAirport,
  String toAirport,
  LocalDate departureDate,
  LocalTime departureTime,
  LocalTime arrivalTime,
  Integer durationMinutes,
  Integer stopsCount,
  String airlineCode,
  String airlineName,
  String airlineLogoUrl,
  BigDecimal price,
  String bookingUrl
) {}
