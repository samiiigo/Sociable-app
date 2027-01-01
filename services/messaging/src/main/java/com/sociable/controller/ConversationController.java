package com.sociable.controller;

import com.sociable.dto.ConversationResponse;
import com.sociable.service.ConversationService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.UUID;

@RestController
public class ConversationController {
    private final ConversationService conversations;
    public ConversationController(ConversationService conversations) { this.conversations = conversations; }

    @PostMapping("/api/groups/{groupId}/conversation")
    public ResponseEntity<ConversationResponse> open(@PathVariable UUID groupId, Principal principal) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(conversations.open(groupId, UUID.fromString(principal.getName())));
    }
}
