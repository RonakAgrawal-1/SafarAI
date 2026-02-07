package com.safarai.api.repository;

import com.safarai.api.entity.FlightDeal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface FlightDealRepository extends JpaRepository<FlightDeal, Long> {
  List<FlightDeal> findByFlightIdOrderByDealPriceAsc(Long flightId);
}
