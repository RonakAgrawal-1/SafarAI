package com.safarai.api.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

@Entity
@Table(name = "flights")
public class Flight {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(optional = false)
  @JoinColumn(name = "from_airport", nullable = false)
  private Airport fromAirport;

  @ManyToOne(optional = false)
  @JoinColumn(name = "to_airport", nullable = false)
  private Airport toAirport;

  @Column(name = "departure_date", nullable = false)
  private LocalDate departureDate;

  @Column(name = "departure_time", nullable = false)
  private LocalTime departureTime;

  @Column(name = "arrival_time", nullable = false)
  private LocalTime arrivalTime;

  @Column(name = "duration_minutes", nullable = false)
  private Integer durationMinutes;

  @Column(name = "stops_count", nullable = false)
  private Integer stopsCount;

  @ManyToOne(optional = false)
  @JoinColumn(name = "airline_id", nullable = false)
  private Airline airline;

  @Column(nullable = false, precision = 10, scale = 2)
  private BigDecimal price;

  @Column(name = "booking_url", nullable = false, length = 1024)
  private String bookingUrl;

  public Long getId() { return id; }
  public Airport getFromAirport() { return fromAirport; }
  public void setFromAirport(Airport fromAirport) { this.fromAirport = fromAirport; }
  public Airport getToAirport() { return toAirport; }
  public void setToAirport(Airport toAirport) { this.toAirport = toAirport; }
  public LocalDate getDepartureDate() { return departureDate; }
  public void setDepartureDate(LocalDate departureDate) { this.departureDate = departureDate; }
  public LocalTime getDepartureTime() { return departureTime; }
  public void setDepartureTime(LocalTime departureTime) { this.departureTime = departureTime; }
  public LocalTime getArrivalTime() { return arrivalTime; }
  public void setArrivalTime(LocalTime arrivalTime) { this.arrivalTime = arrivalTime; }
  public Integer getDurationMinutes() { return durationMinutes; }
  public void setDurationMinutes(Integer durationMinutes) { this.durationMinutes = durationMinutes; }
  public Integer getStopsCount() { return stopsCount; }
  public void setStopsCount(Integer stopsCount) { this.stopsCount = stopsCount; }
  public Airline getAirline() { return airline; }
  public void setAirline(Airline airline) { this.airline = airline; }
  public BigDecimal getPrice() { return price; }
  public void setPrice(BigDecimal price) { this.price = price; }
  public String getBookingUrl() { return bookingUrl; }
  public void setBookingUrl(String bookingUrl) { this.bookingUrl = bookingUrl; }
}
