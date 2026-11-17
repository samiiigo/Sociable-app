package com.sociable.controller;

import com.sociable.dto.*;
import com.sociable.service.MessageService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import java.security.Principal;
import java.util.UUID;

@RestController
public class MessageController {
    private final MessageService messages;
    public MessageController(MessageService messages) { this.messages = messages; }

    @PostMapping("/api/conversations/{conversationId}/messages")
    public ResponseEntity<MessageResponse> send(@PathVariable UUID conversationId,
            @RequestBody SendMessageRequest request, Principal principal) {
        var result = messages.send(conversationId, UUID.fromString(principal.getName()), request);
        return ResponseEntity.status(result.created() ? HttpStatus.CREATED : HttpStatus.OK)
                .cacheControl(CacheControl.noStore()).body(result.message());
    }
}
