package com.safarai.api.controller;

import com.safarai.api.dto.FlightDto;
import com.safarai.api.dto.PagedResponse;
import com.safarai.api.service.FlightService;
import com.safarai.api.service.SortBy;
import com.safarai.api.service.StopsFilter;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Set;

@RestController
@RequestMapping("/api/v1/flights")
@Validated
public class FlightController {
  private final FlightService flightService;

  public FlightController(FlightService flightService) {
    this.flightService = flightService;
  }

  @GetMapping("/search")
  public PagedResponse<FlightDto> search(
      @RequestParam @NotBlank String from,
      @RequestParam @NotBlank String to,
      @RequestParam @NotNull LocalDate date,
      @RequestParam(required = false) Set<String> airlines,
      @RequestParam(required = false) Set<StopsFilter> stops,
      @RequestParam(defaultValue = "CHEAPEST") SortBy sort,
      @RequestParam(defaultValue = "0") @Min(0) int page,
      @RequestParam(defaultValue = "50") @Min(1) @Max(100) int size
  ) {
    return flightService.search(from, to, date, airlines, stops, sort, page, size);
  }
}
