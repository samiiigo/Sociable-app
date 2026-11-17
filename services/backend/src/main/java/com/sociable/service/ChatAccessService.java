package com.sociable.service;

import com.sociable.repository.ChatAccessRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.UUID;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class ChatAccessService {
    private final ChatAccessRepository repository;
    private final Clock clock;
    @Autowired
    public ChatAccessService(ChatAccessRepository repository) { this(repository, Clock.systemUTC()); }
    ChatAccessService(ChatAccessRepository repository, Clock clock) { this.repository = repository; this.clock = clock; }

    public boolean canAccess(UUID conversationId, UUID userId) {
        return repository.findAccess(conversationId, userId).filter(access -> access.member()
                && Set.of("open", "full", "closed").contains(access.groupStatus() == null ? "" : access.groupStatus())
                && access.eventEnd() != null
                && clock.instant().isBefore(access.eventEnd().toInstant().plus(24, ChronoUnit.HOURS))).isPresent();
    }
}
