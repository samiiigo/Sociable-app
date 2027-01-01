package com.sociable.realtime;

import com.sociable.config.MessagingSecurityConfig;
import com.sociable.controller.ConversationController;
import com.sociable.dto.ConversationResponse;
import com.sociable.repository.ConversationRepository;
import com.sociable.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import java.time.OffsetDateTime;
import java.util.UUID;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ConversationController.class)
@Import({MessagingSecurityConfig.class, ConversationService.class})
class ConversationEndpointTest {
    @Autowired MockMvc mvc;
    @MockBean ChatAccessService access;
    @MockBean ConversationRepository conversations;
    @MockBean UnreadService unread;
    final UUID group = UUID.randomUUID(), user = UUID.fromString(TestTokens.USER);
    @DynamicPropertySource static void secret(DynamicPropertyRegistry registry) {
        registry.add("MESSAGING_TOKEN_SECRET", () -> TestTokens.SECRET);
    }
    String path() { return "/api/groups/" + group + "/conversation"; }

    @Test void opensForVerifiedUserAndReturnsSameConversationOnRetry() throws Exception {
        var response = new ConversationResponse(UUID.randomUUID(), group, OffsetDateTime.now());
        when(access.canAccessGroup(group, user)).thenReturn(true);
        when(conversations.getOrCreate(group)).thenReturn(response);
        for (int i = 0; i < 2; i++) {
            mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                    .andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                    .andExpect(jsonPath("$.id").value(response.id().toString()))
                    .andExpect(jsonPath("$.groupId").value(group.toString()));
        }
        verify(access, times(2)).canAccessGroup(group, user);
    }

    @Test void deniedMembershipOrExpiryNeverCreatesOrReturnsConversation() throws Exception {
        mvc.perform(post(path()).header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isForbidden());
        verifyNoInteractions(conversations);
    }

    @Test void missingAndInvalidTokensCannotOpenConversation() throws Exception {
        mvc.perform(post(path())).andExpect(status().isUnauthorized());
        mvc.perform(post(path()).header("Authorization", "Bearer invalid")).andExpect(status().isUnauthorized());
        verifyNoInteractions(access, conversations);
    }

    @Test void malformedGroupIdIsRejected() throws Exception {
        mvc.perform(post("/api/groups/not-a-uuid/conversation")
                .header("Authorization", "Bearer " + TestTokens.token(TestTokens.USER)))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(access, conversations);
    }
}
