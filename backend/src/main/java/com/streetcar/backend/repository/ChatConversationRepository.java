package com.streetcar.backend.repository;

import com.streetcar.backend.model.ChatConversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;

public interface ChatConversationRepository extends JpaRepository<ChatConversation, Long> {

    /** Moves the conversation's updatedAt on to the time of its newest message. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update ChatConversation c set c.updatedAt = :at where c.id = :id")
    int touch(@Param("id") long id, @Param("at") OffsetDateTime at);
}
