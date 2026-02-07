package com.safarai.api.service;

import com.safarai.api.dto.FlightDto;
import com.safarai.api.dto.PagedResponse;
import com.safarai.api.entity.Flight;
import com.safarai.api.repository.FlightRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

@Service
public class FlightService {
  private final FlightRepository flightRepository;

  public FlightService(FlightRepository flightRepository) {
    this.flightRepository = flightRepository;
  }

  public PagedResponse<FlightDto> search(
      String from,
      String to,
      LocalDate date,
      Set<String> airlineCodes,
      Set<StopsFilter> stops,
      SortBy sortBy,
      int page,
      int size
  ) {
    Specification<Flight> specification = (root, query, cb) -> {
      List<Predicate> predicates = new ArrayList<>();
      predicates.add(cb.equal(cb.upper(root.get("fromAirport").get("code")), from.toUpperCase()));
      predicates.add(cb.equal(cb.upper(root.get("toAirport").get("code")), to.toUpperCase()));
      predicates.add(cb.equal(root.get("departureDate"), date));

      if (airlineCodes != null && !airlineCodes.isEmpty()) {
        Set<String> normalized = airlineCodes.stream().map(String::toUpperCase).collect(Collectors.toSet());
        predicates.add(cb.upper(root.get("airline").get("code")).in(normalized));
      }

      if (stops != null && !stops.isEmpty()) {
        List<Predicate> stopPredicates = new ArrayList<>();
        if (stops.contains(StopsFilter.NON_STOP)) {
          stopPredicates.add(cb.equal(root.get("stopsCount"), 0));
        }
        if (stops.contains(StopsFilter.ONE_STOP)) {
          stopPredicates.add(cb.equal(root.get("stopsCount"), 1));
        }
        if (stops.contains(StopsFilter.MULTI_STOP)) {
          stopPredicates.add(cb.greaterThan(root.get("stopsCount"), 1));
        }
        predicates.add(cb.or(stopPredicates.toArray(new Predicate[0])));
      }

      return cb.and(predicates.toArray(new Predicate[0]));
    };

    Sort sort = switch (sortBy) {
      case FASTEST -> Sort.by(Sort.Order.asc("durationMinutes"), Sort.Order.asc("price"));
      case CHEAPEST -> Sort.by(Sort.Order.asc("price"), Sort.Order.asc("durationMinutes"));
    };

    Pageable pageable = PageRequest.of(page, size, sort);
    Page<Flight> result = flightRepository.findAll(specification, pageable);

    List<FlightDto> items = result.getContent().stream().map(this::toDto).toList();

    return new PagedResponse<>(items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
  }

  private FlightDto toDto(Flight flight) {
    return new FlightDto(
      flight.getId(),
      flight.getFromAirport().getCode(),
      flight.getToAirport().getCode(),
      flight.getDepartureDate(),
      flight.getDepartureTime(),
      flight.getArrivalTime(),
      flight.getDurationMinutes(),
      flight.getStopsCount(),
      flight.getAirline().getCode(),
      flight.getAirline().getName(),
      flight.getAirline().getLogoUrl(),
      flight.getPrice(),
      flight.getBookingUrl()
    );
  }
}
