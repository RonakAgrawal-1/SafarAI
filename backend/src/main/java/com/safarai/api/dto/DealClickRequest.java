package com.safarai.api.dto;

import jakarta.validation.constraints.NotNull;

public record DealClickRequest(@NotNull Long flightId) {}
