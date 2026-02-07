package com.safarai.api.dto;

import java.math.BigDecimal;

public record FlightDealDto(
  Long id,
  String platformName,
  BigDecimal dealPrice,
  String dealUrl,
  String note
) {}
