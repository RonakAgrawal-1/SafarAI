package com.safarai.api.dto;

import java.time.LocalDate;
import java.util.List;

public class SmartQueryParseResponse {
  private final String tripType;
  private final int passengers;
  private final List<SmartQueryLegDto> legs;
  private final LocalDate returnDate;
  private final List<String> unresolvedPlaces;
  private final String message;

  public SmartQueryParseResponse(
      String tripType,
      int passengers,
      List<SmartQueryLegDto> legs,
      LocalDate returnDate,
      List<String> unresolvedPlaces,
      String message
  ) {
    this.tripType = tripType;
    this.passengers = passengers;
    this.legs = legs;
    this.returnDate = returnDate;
    this.unresolvedPlaces = unresolvedPlaces;
    this.message = message;
  }

  public String getTripType() {
    return tripType;
  }

  public int getPassengers() {
    return passengers;
  }

  public List<SmartQueryLegDto> getLegs() {
    return legs;
  }

  public LocalDate getReturnDate() {
    return returnDate;
  }

  public List<String> getUnresolvedPlaces() {
    return unresolvedPlaces;
  }

  public String getMessage() {
    return message;
  }
}

