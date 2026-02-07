package com.safarai.api.entity;

import jakarta.persistence.*;
import java.math.BigDecimal;

@Entity
@Table(name = "flight_deals")
public class FlightDeal {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(optional = false)
  @JoinColumn(name = "flight_id", nullable = false)
  private Flight flight;

  @Column(name = "platform_name", nullable = false)
  private String platformName;

  @Column(name = "deal_price", nullable = false, precision = 10, scale = 2)
  private BigDecimal dealPrice;

  @Column(name = "deal_url", nullable = false, length = 1024)
  private String dealUrl;

  @Column(name = "note")
  private String note;

  public Long getId() { return id; }
  public Flight getFlight() { return flight; }
  public void setFlight(Flight flight) { this.flight = flight; }
  public String getPlatformName() { return platformName; }
  public void setPlatformName(String platformName) { this.platformName = platformName; }
  public BigDecimal getDealPrice() { return dealPrice; }
  public void setDealPrice(BigDecimal dealPrice) { this.dealPrice = dealPrice; }
  public String getDealUrl() { return dealUrl; }
  public void setDealUrl(String dealUrl) { this.dealUrl = dealUrl; }
  public String getNote() { return note; }
  public void setNote(String note) { this.note = note; }
}
