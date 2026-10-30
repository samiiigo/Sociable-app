package com.sociable.controller;

import com.sociable.dto.EventGroupSummary;
import com.sociable.service.EventGroupJoinService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class EventGroupJoinController {
    private final EventGroupJoinService groups;

    @PostMapping("/api/groups/{groupId}/join")
    public EventGroupSummary join(@PathVariable UUID groupId, Principal principal) {
        return groups.join(groupId, UUID.fromString(principal.getName()));
    }
}
