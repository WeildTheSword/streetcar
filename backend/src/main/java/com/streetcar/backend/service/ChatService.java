package com.streetcar.backend.service;

import com.streetcar.backend.model.ChatConversation;
import com.streetcar.backend.model.ChatMessage;
import com.streetcar.backend.model.ChatMessageEntry;
import com.streetcar.backend.model.ChatOpenRequest;
import com.streetcar.backend.model.ChatParticipant;
import com.streetcar.backend.model.ChatPerson;
import com.streetcar.backend.model.ChatSummary;
import com.streetcar.backend.model.User;
import com.streetcar.backend.repository.ChatConversationRepository;
import com.streetcar.backend.repository.ChatMessageRepository;
import com.streetcar.backend.repository.ChatParticipantRepository;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Clock;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Live chat between any two signed-in people (SCRUM-196): their
 * conversations, the messages in them and what each has read. Only the
 * people in a conversation may read it or write to it. New messages and read
 * markers go out through {@link ChatHub} once the transaction commits.
 */
@Service
public class ChatService {
    static final int MAX_BODY = 4000;

    private final ChatConversationRepository conversations;
    private final ChatParticipantRepository participants;
    private final ChatMessageRepository messages;
    private final ChatPeople people;
    private final ApplicationEventPublisher events;
    private final Clock clock;
    private final TransactionTemplate newTransaction;

    public ChatService(ChatConversationRepository conversations, ChatParticipantRepository participants,
                       ChatMessageRepository messages, ChatPeople people, ApplicationEventPublisher events,
                       Clock clock, PlatformTransactionManager transactions) {
        this.conversations = conversations;
        this.participants = participants;
        this.messages = messages;
        this.people = people;
        this.events = events;
        this.clock = clock;
        this.newTransaction = new TransactionTemplate(transactions);
        this.newTransaction.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    }

    /** Every conversation this person is in, the most recently active first. */
    @Transactional(readOnly = true)
    public List<ChatSummary> conversations(long userId) {
        return participants.findByUserId(userId).stream()
                .map(mine -> summary(userId, mine.getConversationId()))
                .flatMap(Optional::stream)
                .sorted(Comparator.comparing(ChatSummary::updatedAt).reversed()
                        .thenComparing(Comparator.comparingLong(ChatSummary::id).reversed()))
                .toList();
    }

    /** The conversation between this person and the one the request names, opened if they have none. */
    @Transactional
    public ChatSummary open(long userId, ChatOpenRequest request) {
        User other = people.resolve(request);
        if (other.getId() == userId) {
            throw new IllegalArgumentException("You cannot start a chat with yourself.");
        }
        long id = conversationBetween(userId, other.getId(), null, now());
        return summary(userId, id).orElseThrow();
    }

    /** The newest 200 messages, or up to 200 after the given one, oldest first. */
    @Transactional(readOnly = true)
    public List<ChatMessageEntry> messages(long userId, long conversationId, Long afterId) {
        mustBeIn(userId, conversationId);
        List<ChatMessage> found;
        if (afterId == null) {
            found = new ArrayList<>(messages.findTop200ByConversationIdOrderByIdDesc(conversationId));
            Collections.reverse(found);
        } else {
            found = messages.findTop200ByConversationIdAndIdGreaterThanOrderByIdAsc(conversationId, afterId);
        }
        return found.stream().map(message -> message.viewedBy(userId)).toList();
    }

    /** Sends a message, trimmed, of 1 to 4000 characters. */
    @Transactional
    public ChatMessageEntry send(long userId, long conversationId, String body) {
        mustBeIn(userId, conversationId);
        String text = body == null ? "" : body.strip();
        if (text.isEmpty() || text.length() > MAX_BODY) {
            throw new IllegalArgumentException("Write a message of 1 to 4000 characters.");
        }
        return post(conversationId, userId, text, now()).viewedBy(userId);
    }

    /** Marks everything in the conversation read for this person. */
    @Transactional
    public void markRead(long userId, long conversationId) {
        mustBeIn(userId, conversationId);
        messages.findTopByConversationIdOrderByIdDesc(conversationId).ifPresent(newest -> {
            participants.markRead(conversationId, userId, newest.getId());
            events.publishEvent(new ChatHub.ConversationRead(conversationId, userId, everyoneIn(conversationId)));
        });
    }

    /** How many messages others sent this person that they have not read, across every conversation. */
    @Transactional(readOnly = true)
    public long unread(long userId) {
        return messages.countUnread(userId);
    }

    /** Up to 30 people this person may write to, matching the text. */
    @Transactional(readOnly = true)
    public List<ChatPerson> contacts(long userId, String query) {
        return people.contacts(userId, query);
    }

    /**
     * A student's opening message to an alum, sent through the older alumni
     * page, lands in their chat too: in the conversation they already have,
     * or a new one marked with the "conversations" row it came from.
     */
    @Transactional
    public ChatMessageEntry deliverOpeningMessage(long studentId, long alumnusId, String text, Long legacyId,
                                                  OffsetDateTime sentAt) {
        long id = conversationBetween(studentId, alumnusId, legacyId, sentAt);
        return post(id, studentId, text, sentAt).viewedBy(studentId);
    }

    private ChatMessage post(long conversationId, long senderId, String text, OffsetDateTime at) {
        ChatMessage saved = messages.save(new ChatMessage(conversationId, senderId, text, at));
        conversations.touch(conversationId, at);
        events.publishEvent(new ChatHub.MessageSent(saved, everyoneIn(conversationId)));
        return saved;
    }

    private Optional<Long> between(long one, long other) {
        return participants.conversationsBetween(one, other).stream().findFirst();
    }

    /**
     * The conversation the pair already has, or a new one. A pair has one: the
     * unique pair_key refuses a second, so when two requests open it at once
     * the loser's insert fails and it returns the winner's. The insert runs in
     * its own transaction, because a failed insert leaves the caller's one
     * unusable on PostgreSQL.
     */
    private long conversationBetween(long one, long other, Long legacyId, OffsetDateTime at) {
        Optional<Long> existing = between(one, other);
        if (existing.isPresent()) {
            return existing.get();
        }
        try {
            return newTransaction.execute(status -> create(one, other, legacyId, at));
        } catch (DataIntegrityViolationException raced) {
            return between(one, other).orElseThrow(() -> raced);
        }
    }

    private long create(long one, long other, Long legacyId, OffsetDateTime at) {
        long id = conversations.save(new ChatConversation(at, legacyId, ChatConversation.pairKey(one, other))).getId();
        participants.save(new ChatParticipant(id, one));
        participants.save(new ChatParticipant(id, other));
        return id;
    }

    private void mustBeIn(long userId, long conversationId) {
        if (!participants.existsByConversationIdAndUserId(conversationId, userId)) {
            throw new AccessDeniedException("You do not have permission to do that.");
        }
    }

    private List<Long> everyoneIn(long conversationId) {
        return participants.findByConversationId(conversationId).stream().map(ChatParticipant::getUserId).toList();
    }

    /** The conversation as this person sees it, or empty when the other person's account is gone. */
    private Optional<ChatSummary> summary(long userId, long conversationId) {
        List<ChatParticipant> inIt = participants.findByConversationId(conversationId);
        long lastRead = inIt.stream()
                .filter(p -> p.getUserId() == userId)
                .map(ChatParticipant::getLastReadMessageId)
                .filter(Objects::nonNull)
                .findFirst().orElse(0L);
        Optional<ChatPerson> other = inIt.stream()
                .filter(p -> p.getUserId() != userId)
                .findFirst()
                .flatMap(p -> people.find(p.getUserId()));
        Optional<ChatConversation> conversation = conversations.findById(conversationId);
        if (other.isEmpty() || conversation.isEmpty()) {
            return Optional.empty();
        }
        ChatMessageEntry last = messages.findTopByConversationIdOrderByIdDesc(conversationId)
                .map(message -> message.viewedBy(userId)).orElse(null);
        long unread = messages.countByConversationIdAndIdGreaterThanAndSenderIdNot(conversationId, lastRead, userId);
        return Optional.of(new ChatSummary(conversationId, other.get(), last, unread,
                conversation.get().getUpdatedAt()));
    }

    private OffsetDateTime now() {
        return OffsetDateTime.now(clock).truncatedTo(ChronoUnit.MICROS);
    }
}
