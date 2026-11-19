package com.sociable.service;

import com.sociable.repository.GroupAccessRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

/** Supplies authoritative group facts; chat policy belongs to messaging. */
@Service
@Transactional(readOnly = true)
public class GroupAccessService {
    private final GroupAccessRepository repository;
    public GroupAccessService(GroupAccessRepository repository) { this.repository = repository; }
    public java.util.List<GroupAccessRepository.JoinedGroup> joinedGroups(UUID userId) {
        return repository.joinedGroups(userId);
    }
    public GroupAccessRepository.Access findGroupAccess(UUID groupId, UUID userId) {
        return repository.findAccess(groupId, userId)
                .orElse(new GroupAccessRepository.Access(false, null, null));
    }
}
