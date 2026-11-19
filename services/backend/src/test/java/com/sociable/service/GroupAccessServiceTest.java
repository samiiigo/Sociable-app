package com.sociable.service;
import com.sociable.repository.GroupAccessRepository;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
class GroupAccessServiceTest {
    @Test void missingGroupReturnsNoMembership() {
        var repository = mock(GroupAccessRepository.class);
        var group = UUID.randomUUID(); var user = UUID.randomUUID();
        when(repository.findAccess(group, user)).thenReturn(Optional.empty());
        assertThat(new GroupAccessService(repository).findGroupAccess(group, user).member()).isFalse();
    }
}
