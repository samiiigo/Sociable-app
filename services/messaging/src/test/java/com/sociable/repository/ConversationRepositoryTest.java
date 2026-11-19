package com.sociable.repository;

import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.*;
import java.util.UUID;
import static org.assertj.core.api.Assertions.*;

class ConversationRepositoryTest {
    @Test void resolvesOnlyExistingConversationsWithoutReadingMembershipTables() {
        var database = new EmbeddedDatabaseBuilder().generateUniqueName(true).setType(EmbeddedDatabaseType.H2).build();
        try {
            var jdbc = new JdbcTemplate(database);
            jdbc.execute("CREATE TABLE conversations (id UUID PRIMARY KEY, event_group_id UUID NOT NULL)");
            var conversation = UUID.randomUUID(); var group = UUID.randomUUID();
            jdbc.update("INSERT INTO conversations VALUES (?, ?)", conversation, group);
            var repository = new ConversationRepository(jdbc);
            assertThat(repository.findGroupId(conversation)).contains(group);
            assertThat(repository.findGroupId(UUID.randomUUID())).isEmpty();
        } finally { database.shutdown(); }
    }
}
