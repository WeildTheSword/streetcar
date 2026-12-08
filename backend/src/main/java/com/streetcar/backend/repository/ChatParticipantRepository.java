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

    /**
     * The students talking to this alum in chat, each once: those who have written in a conversation they
     * share with them (SCRUM-224). An alum opening a chat, or writing into it, does not count until the
     * student writes. Every id is a users id.
     */
    @Query("select distinct b.userId from ChatParticipant a, ChatParticipant b, User u "
            + "where a.conversationId = b.conversationId and a.userId = :alumnusId and b.userId <> :alumnusId "
            + "and u.id = b.userId and u.role = 'STUDENT' "
            + "and exists (select m.id from ChatMessage m "
            + "where m.conversationId = b.conversationId and m.senderId = b.userId) "
            + "order by b.userId")
    List<Long> studentsWhoWroteTo(@Param("alumnusId") long alumnusId);

    /** The alumni this student has written to in chat, each once: the mirror of {@link #studentsWhoWroteTo}. */
    @Query("select distinct b.userId from ChatParticipant a, ChatParticipant b, User u "
            + "where a.conversationId = b.conversationId and a.userId = :studentId and b.userId <> :studentId "
            + "and u.id = b.userId and u.role = 'ALUMNI' "
            + "and exists (select m.id from ChatMessage m "
            + "where m.conversationId = a.conversationId and m.senderId = a.userId) "
            + "order by b.userId")
    List<Long> alumniWrittenToBy(@Param("studentId") long studentId);

    /** Marks everything up to this message read for this person. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update ChatParticipant p set p.lastReadMessageId = :messageId "
            + "where p.conversationId = :conversationId and p.userId = :userId")
    int markRead(@Param("conversationId") long conversationId, @Param("userId") long userId,
                 @Param("messageId") long messageId);
}
