package com.sociable.controller;

import com.sociable.dto.EventGroupMember;
import com.sociable.dto.EventGroupSummary;
import com.sociable.service.EventGroupLifecycleService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.security.Principal;
import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class EventGroupLifecycleController {
    private final EventGroupLifecycleService groups;

    @GetMapping(value = "/api/groups", params = "mine=true")
    public List<EventGroupSummary> mine(Principal principal) {
        return groups.mine(UUID.fromString(principal.getName()));
    }

    @GetMapping("/api/groups/{groupId}/members")
    public List<EventGroupMember> members(@PathVariable UUID groupId, Principal principal) {
        return groups.members(groupId, UUID.fromString(principal.getName()));
    }

    @PostMapping("/api/groups/{groupId}/leave")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@PathVariable UUID groupId, Principal principal) {
        groups.leave(groupId, UUID.fromString(principal.getName()));
    }

    @DeleteMapping("/api/groups/{groupId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID groupId, Principal principal) {
        groups.delete(groupId, UUID.fromString(principal.getName()));
    }
}
