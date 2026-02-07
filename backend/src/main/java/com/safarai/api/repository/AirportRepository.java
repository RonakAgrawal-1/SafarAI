package com.safarai.api.repository;

import com.safarai.api.entity.Airport;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AirportRepository extends JpaRepository<Airport, Long> {
  List<Airport> findAllByOrderByCityAsc();
  List<Airport> findTop10ByCodeContainingIgnoreCaseOrCityContainingIgnoreCaseOrderByCityAsc(String codeQuery, String cityQuery);
}
