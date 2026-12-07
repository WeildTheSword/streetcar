package com.streetcar.backend.repository;

import com.streetcar.backend.model.ChatParticipant;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ChatParticipantRepository extends JpaRepository<ChatParticipant, ChatParticipant.Key> {

    /** Every conversation this person is in. */
    List<ChatParticipant> findByUserId(long userId);

    /** Everyone in this conversation. */
    List<ChatParticipant> findByConversationId(long conversationId);

    boolean existsByConversationIdAndUserId(long conversationId, long userId);

    /** The conversations both people are in, oldest first. */
    @Query("select a.conversationId from ChatParticipant a, ChatParticipant b "
            + "where a.conversationId = b.conversationId and a.userId = :one and b.userId = :other "
            + "order by a.conversationId")
    List<Long> conversationsBetween(@Param("one") long one, @Param("other") long other);

    /** Marks everything up to this message read for this person. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update ChatParticipant p set p.lastReadMessageId = :messageId "
            + "where p.conversationId = :conversationId and p.userId = :userId")
    int markRead(@Param("conversationId") long conversationId, @Param("userId") long userId,
                 @Param("messageId") long messageId);
}
