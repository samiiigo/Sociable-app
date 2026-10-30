package com.sociable.controller;

import com.sociable.dto.CreateEventGroupRequest;
import com.sociable.dto.EventGroupSummary;
import com.sociable.service.EventGroupService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/events/{eventId}/groups")
@RequiredArgsConstructor
public class EventGroupController {
    private final EventGroupService groups;

    @GetMapping
    public List<EventGroupSummary> list(@PathVariable UUID eventId, Principal principal) {
        return groups.getEventGroups(eventId, UUID.fromString(principal.getName()));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EventGroupSummary create(@PathVariable UUID eventId, Principal principal,
                                     @Valid @RequestBody CreateEventGroupRequest request) {
        return groups.create(eventId, UUID.fromString(principal.getName()), request);
    }
}
