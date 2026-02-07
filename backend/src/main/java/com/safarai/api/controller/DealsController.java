package com.safarai.api.controller;

import com.safarai.api.dto.DealClickRequest;
import com.safarai.api.dto.FlightDealDto;
import com.safarai.api.entity.DealClick;
import com.safarai.api.entity.Flight;
import com.safarai.api.repository.FlightDealRepository;
import com.safarai.api.repository.DealClickRepository;
import com.safarai.api.repository.FlightRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;

@RestController
@RequestMapping("/api/v1/deals")
public class DealsController {
  private final FlightRepository flightRepository;
  private final FlightDealRepository flightDealRepository;
  private final DealClickRepository dealClickRepository;

  public DealsController(
    FlightRepository flightRepository,
    FlightDealRepository flightDealRepository,
    DealClickRepository dealClickRepository
  ) {
    this.flightRepository = flightRepository;
    this.flightDealRepository = flightDealRepository;
    this.dealClickRepository = dealClickRepository;
  }

  @GetMapping("/{flightId}/options")
  public List<FlightDealDto> options(@PathVariable Long flightId) {
    return flightDealRepository.findByFlightIdOrderByDealPriceAsc(flightId).stream()
      .map(d -> new FlightDealDto(d.getId(), d.getPlatformName(), d.getDealPrice(), d.getDealUrl(), d.getNote()))
      .toList();
  }

  @PostMapping("/click")
  @ResponseStatus(HttpStatus.ACCEPTED)
  public void trackClick(@RequestBody @Valid DealClickRequest request, HttpServletRequest servletRequest) {
    Flight flight = flightRepository.findById(request.flightId())
      .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Flight not found"));

    DealClick click = new DealClick();
    click.setFlight(flight);
    click.setClickedAt(Instant.now());
    click.setUserAgent(servletRequest.getHeader("User-Agent"));
    dealClickRepository.save(click);
  }
}
