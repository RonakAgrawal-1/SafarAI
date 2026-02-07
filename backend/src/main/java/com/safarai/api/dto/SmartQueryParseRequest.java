package com.safarai.api.dto;

import jakarta.validation.constraints.NotBlank;

public class SmartQueryParseRequest {
  @NotBlank
  private String query;
  private String defaultDate;

  public String getQuery() {
    return query;
  }

  public void setQuery(String query) {
    this.query = query;
  }

  public String getDefaultDate() {
    return defaultDate;
  }

  public void setDefaultDate(String defaultDate) {
    this.defaultDate = defaultDate;
  }
}

