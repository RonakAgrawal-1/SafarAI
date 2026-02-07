package com.safarai.api.controller;

import com.safarai.api.dto.AirportDto;
import com.safarai.api.repository.AirportRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/airports")
public class AirportController {
  private final AirportRepository airportRepository;

  public AirportController(AirportRepository airportRepository) {
    this.airportRepository = airportRepository;
  }

  @GetMapping
  public List<AirportDto> search(@RequestParam(defaultValue = "") String query) {
    String q = query.trim();
    if (q.length() < 1) {
      return airportRepository
        .findAllByOrderByCityAsc()
        .stream()
        .map(a -> new AirportDto(a.getId(), a.getCode(), a.getCity(), a.getCountry()))
        .toList();
    }

    return airportRepository
      .findTop10ByCodeContainingIgnoreCaseOrCityContainingIgnoreCaseOrderByCityAsc(q, q)
      .stream()
      .map(a -> new AirportDto(a.getId(), a.getCode(), a.getCity(), a.getCountry()))
      .toList();
  }
}
