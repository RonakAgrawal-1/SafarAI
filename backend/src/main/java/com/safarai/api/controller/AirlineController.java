package com.safarai.api.controller;

import com.safarai.api.dto.AirlineDto;
import com.safarai.api.repository.AirlineRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/airlines")
public class AirlineController {
  private final AirlineRepository airlineRepository;

  public AirlineController(AirlineRepository airlineRepository) {
    this.airlineRepository = airlineRepository;
  }

  @GetMapping
  public List<AirlineDto> list() {
    return airlineRepository.findAllByOrderByNameAsc().stream()
      .map(a -> new AirlineDto(a.getId(), a.getCode(), a.getName(), a.getLogoUrl()))
      .toList();
  }
}
