package com.safarai.api.repository;

import com.safarai.api.entity.Airline;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AirlineRepository extends JpaRepository<Airline, Long> {
  List<Airline> findAllByOrderByNameAsc();
}
