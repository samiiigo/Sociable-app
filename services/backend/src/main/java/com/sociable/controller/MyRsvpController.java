package com.sociable.controller;

import com.sociable.service.RsvpService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/rsvps")
@RequiredArgsConstructor
public class MyRsvpController {
    private final RsvpService rsvpService;

    @GetMapping(params = "mine=true")
    public List<UUID> mine(Principal principal) {
        return rsvpService.getMine(UUID.fromString(principal.getName()));
    }
}
