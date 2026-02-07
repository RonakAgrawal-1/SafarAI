package com.safarai.api.dto;

import java.time.LocalDate;

public class SmartQueryLegDto {
  private final String fromCode;
  private final String fromCity;
  private final String toCode;
  private final String toCity;
  private final LocalDate date;

  public SmartQueryLegDto(String fromCode, String fromCity, String toCode, String toCity, LocalDate date) {
    this.fromCode = fromCode;
    this.fromCity = fromCity;
    this.toCode = toCode;
    this.toCity = toCity;
    this.date = date;
  }

  public String getFromCode() {
    return fromCode;
  }

  public String getFromCity() {
    return fromCity;
  }

  public String getToCode() {
    return toCode;
  }

  public String getToCity() {
    return toCity;
  }

  public LocalDate getDate() {
    return date;
  }
}

