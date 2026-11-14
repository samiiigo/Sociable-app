package com.sociable.controller;

import com.sociable.service.ChatAccessService;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
public class InternalChatAccessController {
    private final ChatAccessService access;
    public InternalChatAccessController(ChatAccessService access) { this.access = access; }

    @GetMapping("/internal/conversations/{conversationId}/members/{userId}/chat-access")
    public ResponseEntity<AccessResponse> check(@PathVariable UUID conversationId, @PathVariable UUID userId) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new AccessResponse(access.canAccess(conversationId, userId)));
    }
    public record AccessResponse(boolean allowed) { }
}
