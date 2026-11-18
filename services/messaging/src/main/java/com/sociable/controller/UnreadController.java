package com.sociable.controller;

import com.sociable.service.UnreadService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.*;

@RestController
public class UnreadController {
    private final UnreadService unread;
    public UnreadController(UnreadService unread) { this.unread = unread; }
    @GetMapping("/api/groups/unread-counts")
    public ResponseEntity<List<UnreadService.Count>> counts(Principal user) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(unread.counts(UUID.fromString(user.getName())));
    }
    @PostMapping("/api/groups/unread-counts/reset")
    public ResponseEntity<Void> resetAll(Principal user) {
        unread.resetAll(UUID.fromString(user.getName()));
        return ResponseEntity.noContent().build();
    }
    @PostMapping("/api/conversations/{conversationId}/unread/reset")
    public ResponseEntity<Void> reset(@PathVariable UUID conversationId, Principal user) {
        unread.reset(UUID.fromString(user.getName()), conversationId);
        return ResponseEntity.noContent().build();
    }
}
