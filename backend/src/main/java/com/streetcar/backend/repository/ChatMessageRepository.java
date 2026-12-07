package com.streetcar.backend.repository;

import com.streetcar.backend.model.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {

    /** The newest 200, newest first: the caller turns them round. */
    List<ChatMessage> findTop200ByConversationIdOrderByIdDesc(long conversationId);

    /** Up to 200 sent after this message, oldest first. */
    List<ChatMessage> findTop200ByConversationIdAndIdGreaterThanOrderByIdAsc(long conversationId, long afterId);

    Optional<ChatMessage> findTopByConversationIdOrderByIdDesc(long conversationId);

    /** Messages others sent here after this one: the person's unread count in the conversation. */
    long countByConversationIdAndIdGreaterThanAndSenderIdNot(long conversationId, long afterId, long senderId);

    /** Every message others sent in this person's conversations that they have not read. */
    @Query("select count(m) from ChatMessage m, ChatParticipant p "
            + "where p.userId = :userId and m.conversationId = p.conversationId and m.senderId <> :userId "
            + "and m.id > coalesce(p.lastReadMessageId, 0)")
    long countUnread(@Param("userId") long userId);
}
