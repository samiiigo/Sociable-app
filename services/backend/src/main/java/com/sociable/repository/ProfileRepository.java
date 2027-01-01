package com.sociable.repository;

import com.sociable.model.Profile;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.UUID;

public interface ProfileRepository extends JpaRepository<Profile, UUID> {

    // Returns one page of profiles, optionally filtered by username.
    // "(:username IS NULL OR ...)" means: skip the filter when no username is
    // given, otherwise match it exactly.
    @Query("""
            SELECT p FROM Profile p
            WHERE (:username IS NULL OR p.username = :username)
            """)
    Page<Profile> findByFilters(
            @Param("username") String username,
            Pageable pageable);
}
