package com.sociable.controller;

import com.sociable.service.GroupAccessService;
import com.sociable.repository.GroupAccessRepository;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
public class InternalGroupAccessController {
    private final GroupAccessService access;
    public InternalGroupAccessController(GroupAccessService access) { this.access = access; }

    @GetMapping("/internal/groups/{groupId}/members/{userId}/access-context")
    public ResponseEntity<GroupAccessRepository.Access> check(@PathVariable UUID groupId, @PathVariable UUID userId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(access.findGroupAccess(groupId, userId));
    }

}
