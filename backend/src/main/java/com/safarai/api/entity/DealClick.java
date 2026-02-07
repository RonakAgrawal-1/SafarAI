package com.safarai.api.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "deal_clicks")
public class DealClick {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @ManyToOne(optional = false)
  @JoinColumn(name = "flight_id", nullable = false)
  private Flight flight;

  @Column(name = "clicked_at", nullable = false)
  private Instant clickedAt;

  @Column(name = "user_agent")
  private String userAgent;

  public Long getId() { return id; }
  public Flight getFlight() { return flight; }
  public void setFlight(Flight flight) { this.flight = flight; }
  public Instant getClickedAt() { return clickedAt; }
  public void setClickedAt(Instant clickedAt) { this.clickedAt = clickedAt; }
  public String getUserAgent() { return userAgent; }
  public void setUserAgent(String userAgent) { this.userAgent = userAgent; }
}
