package com.safarai.api.controller;

import com.safarai.api.dto.SmartQueryParseRequest;
import com.safarai.api.dto.SmartQueryParseResponse;
import com.safarai.api.service.SmartQueryService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/smart-query")
public class SmartQueryController {
  private final SmartQueryService smartQueryService;

  public SmartQueryController(SmartQueryService smartQueryService) {
    this.smartQueryService = smartQueryService;
  }

  @PostMapping("/parse")
  public SmartQueryParseResponse parse(@RequestBody @Valid SmartQueryParseRequest request) {
    return smartQueryService.parse(request.getQuery(), request.getDefaultDate());
  }
}

