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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.test.util.ReflectionTestUtils;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

class ChatServiceTest {
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-12-07T15:00:00Z"), ZoneId.of("America/Chicago"));
    private static final OffsetDateTime NOW = OffsetDateTime.now(CLOCK);
    private static final long ME = 5;
    private static final long SARAH = 20;
    private static final long OUTSIDER = 99;

    private ChatConversationRepository conversations;
    private ChatParticipantRepository participants;
    private ChatMessageRepository messages;
    private ChatPeople people;
    private ApplicationEventPublisher events;
    private ChatService service;

    private final ChatPerson sarahPerson = new ChatPerson(SARAH, "Sarah Kim", "ALUMNI", "Goldman Sachs IBD", null);

    @BeforeEach
    void setUp() {
        conversations = mock(ChatConversationRepository.class);
        participants = mock(ChatParticipantRepository.class);
        messages = mock(ChatMessageRepository.class);
        people = mock(ChatPeople.class);
        events = mock(ApplicationEventPublisher.class);
        service = new ChatService(conversations, participants, messages, people, events, CLOCK,
                mock(PlatformTransactionManager.class));
    }

    private static ChatConversation conversation(long id, OffsetDateTime updated) {
        ChatConversation conversation = new ChatConversation(updated, null);
        ReflectionTestUtils.setField(conversation, "id", id);
        return conversation;
    }

    private static ChatParticipant participant(long conversationId, long userId, Long lastRead) {
        ChatParticipant participant = new ChatParticipant(conversationId, userId);
        ReflectionTestUtils.setField(participant, "lastReadMessageId", lastRead);
        return participant;
    }

    private static ChatMessage message(long id, long conversationId, long sender, String body) {
        ChatMessage message = new ChatMessage(conversationId, sender, body, NOW);
        ReflectionTestUtils.setField(message, "id", id);
        return message;
    }

    private static User user(long id, String role) {
        User user = new User("u" + id + "@tulane.edu", null, role, "User " + id);
        ReflectionTestUtils.setField(user, "id", id);
        return user;
    }

    /** Conversation 1 between ME and SARAH, with ME having read up to message lastRead. */
    private void conversationWithSarah(long id, OffsetDateTime updated, Long lastRead) {
        when(participants.findByConversationId(id))
                .thenReturn(List.of(participant(id, ME, lastRead), participant(id, SARAH, null)));
        when(conversations.findById(id)).thenReturn(Optional.of(conversation(id, updated)));
        when(people.find(SARAH)).thenReturn(Optional.of(sarahPerson));
    }

    private void savesMessagesAs(long id) {
        when(messages.save(any(ChatMessage.class))).thenAnswer(call -> {
            ChatMessage saved = call.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", id);
            return saved;
        });
    }

    private void meIn(long conversationId) {
        when(participants.existsByConversationIdAndUserId(conversationId, ME)).thenReturn(true);
    }

    @Test
    void conversationsAreNewestFirstWithTheOtherPersonTheLastMessageAndTheUnreadCount() {
        // Arrange
        when(participants.findByUserId(ME)).thenReturn(List.of(participant(1, ME, 3L), participant(2, ME, null)));
        conversationWithSarah(1, NOW.minusDays(1), 3L);
        conversationWithSarah(2, NOW, null);
        when(messages.findTopByConversationIdOrderByIdDesc(1)).thenReturn(Optional.of(message(4, 1, SARAH, "Hi")));
        when(messages.findTopByConversationIdOrderByIdDesc(2)).thenReturn(Optional.empty());
        when(messages.countByConversationIdAndIdGreaterThanAndSenderIdNot(1, 3, ME)).thenReturn(1L);
        when(messages.countByConversationIdAndIdGreaterThanAndSenderIdNot(2, 0, ME)).thenReturn(0L);

        // Act
        List<ChatSummary> list = service.conversations(ME);

        // Assert
        assertEquals(List.of(2L, 1L), list.stream().map(ChatSummary::id).toList());
        ChatSummary older = list.get(1);
        assertEquals(sarahPerson, older.other());
        assertEquals(new ChatMessageEntry(4, 1, SARAH, false, "Hi", NOW), older.lastMessage());
        assertEquals(1, older.unreadCount());
        assertNull(list.get(0).lastMessage());
    }

    @Test
    void aConversationWhoseOtherAccountIsGoneIsLeftOut() {
        // Arrange
        when(participants.findByUserId(ME)).thenReturn(List.of(participant(1, ME, null)));
        when(participants.findByConversationId(1)).thenReturn(List.of(participant(1, ME, null)));
        when(conversations.findById(1L)).thenReturn(Optional.of(conversation(1, NOW)));

        // Act
        List<ChatSummary> list = service.conversations(ME);

        // Assert
        assertEquals(List.of(), list);
    }

    @Test
    void openingAChatThePairAlreadyHasReturnsIt() {
        // Arrange
        ChatOpenRequest request = new ChatOpenRequest(null, SARAH, null);
        when(people.resolve(request)).thenReturn(user(SARAH, "ALUMNI"));
        when(participants.conversationsBetween(ME, SARAH)).thenReturn(List.of(7L));
        conversationWithSarah(7, NOW, null);

        // Act
        ChatSummary summary = service.open(ME, request);

        // Assert
        assertEquals(7, summary.id());
        assertEquals(sarahPerson, summary.other());
        verify(conversations, never()).save(any());
    }

    @Test
    void openingANewChatCreatesTheConversationWithBothPeople() {
        // Arrange
        ChatOpenRequest request = new ChatOpenRequest(SARAH, null, null);
        when(people.resolve(request)).thenReturn(user(SARAH, "ALUMNI"));
        when(participants.conversationsBetween(ME, SARAH)).thenReturn(List.of());
        when(conversations.save(any(ChatConversation.class))).thenAnswer(call -> {
            ChatConversation saved = call.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 8L);
            return saved;
        });
        conversationWithSarah(8, NOW, null);

        // Act
        ChatSummary summary = service.open(ME, request);

        // Assert
        assertEquals(8, summary.id());
        assertEquals(0, summary.unreadCount());
        ArgumentCaptor<ChatConversation> created = ArgumentCaptor.forClass(ChatConversation.class);
        verify(conversations).save(created.capture());
        assertEquals(NOW, created.getValue().getCreatedAt());
        assertNull(created.getValue().getLegacyConversationId());
        assertEquals("5:20", created.getValue().getPairKey());
        ArgumentCaptor<ChatParticipant> joined = ArgumentCaptor.forClass(ChatParticipant.class);
        verify(participants, times(2)).save(joined.capture());
        assertEquals(List.of(ME, SARAH), joined.getAllValues().stream().map(ChatParticipant::getUserId).toList());
    }

    @Test
    void openingAChatWithYourselfIsRefused() {
        // Arrange
        ChatOpenRequest request = new ChatOpenRequest(ME, null, null);
        when(people.resolve(request)).thenReturn(user(ME, "STUDENT"));

        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.open(ME, request));
        verify(conversations, never()).save(any());
    }

    @Test
    void openingAChatWithNobodyIsNotFound() {
        // Arrange
        ChatOpenRequest request = new ChatOpenRequest(null, null, "morgan-thibodaux");
        when(people.resolve(request)).thenThrow(new NoSuchElementException("That person could not be found."));

        // Act and Assert
        assertThrows(NoSuchElementException.class, () -> service.open(ME, request));
    }

    @Test
    void someoneOutsideAConversationCannotReadWriteOrMarkIt() {
        // Arrange
        when(participants.existsByConversationIdAndUserId(1, OUTSIDER)).thenReturn(false);

        // Act and Assert
        assertThrows(AccessDeniedException.class, () -> service.messages(OUTSIDER, 1, null));
        assertThrows(AccessDeniedException.class, () -> service.send(OUTSIDER, 1, "Hello"));
        assertThrows(AccessDeniedException.class, () -> service.markRead(OUTSIDER, 1));
        verify(messages, never()).save(any());
        verifyNoInteractions(events);
    }

    @Test
    void messagesAreTheNewestOldestFirstWithMineForTheCaller() {
        // Arrange
        meIn(1);
        when(messages.findTop200ByConversationIdOrderByIdDesc(1))
                .thenReturn(List.of(message(3, 1, ME, "Thanks"), message(2, 1, SARAH, "Sure")));

        // Act
        List<ChatMessageEntry> found = service.messages(ME, 1, null);

        // Assert
        assertEquals(List.of(2L, 3L), found.stream().map(ChatMessageEntry::id).toList());
        assertFalse(found.get(0).mine());
        assertTrue(found.get(1).mine());
    }

    @Test
    void messagesAfterAnIdAreOnlyTheLaterOnes() {
        // Arrange
        meIn(1);
        when(messages.findTop200ByConversationIdAndIdGreaterThanOrderByIdAsc(1, 2))
                .thenReturn(List.of(message(3, 1, SARAH, "New")));

        // Act
        List<ChatMessageEntry> found = service.messages(ME, 1, 2L);

        // Assert
        assertEquals(List.of(new ChatMessageEntry(3, 1, SARAH, false, "New", NOW)), found);
    }

    @Test
    void sendingTrimsSavesMovesTheConversationOnAndTellsEveryoneInIt() {
        // Arrange
        meIn(1);
        savesMessagesAs(11);
        when(participants.findByConversationId(1))
                .thenReturn(List.of(participant(1, ME, null), participant(1, SARAH, null)));

        // Act
        ChatMessageEntry sent = service.send(ME, 1, "  Hello there  ");

        // Assert
        assertEquals(new ChatMessageEntry(11, 1, ME, true, "Hello there", NOW), sent);
        verify(conversations).touch(1, NOW);
        ArgumentCaptor<ChatHub.MessageSent> event = ArgumentCaptor.forClass(ChatHub.MessageSent.class);
        verify(events).publishEvent(event.capture());
        assertEquals(List.of(ME, SARAH), event.getValue().participants());
        assertEquals(11L, event.getValue().message().getId());
    }

    @Test
    void aMessageMustBeOneTo4000CharactersOnceTrimmed() {
        // Arrange
        meIn(1);
        savesMessagesAs(13);

        // Act and Assert
        assertThrows(IllegalArgumentException.class, () -> service.send(ME, 1, null));
        assertThrows(IllegalArgumentException.class, () -> service.send(ME, 1, "   "));
        assertThrows(IllegalArgumentException.class, () -> service.send(ME, 1, "x".repeat(4001)));
        verify(messages, never()).save(any());
        assertEquals(4000, service.send(ME, 1, " " + "x".repeat(4000) + " ").body().length());
    }

    @Test
    void readingMarksTheNewestMessageAndTellsEveryoneInIt() {
        // Arrange
        meIn(1);
        when(messages.findTopByConversationIdOrderByIdDesc(1)).thenReturn(Optional.of(message(9, 1, SARAH, "Hi")));
        when(participants.findByConversationId(1))
                .thenReturn(List.of(participant(1, ME, null), participant(1, SARAH, null)));

        // Act
        service.markRead(ME, 1);

        // Assert
        verify(participants).markRead(1, ME, 9);
        verify(events).publishEvent(new ChatHub.ConversationRead(1, ME, List.of(ME, SARAH)));
    }

    @Test
    void readingAnEmptyConversationChangesNothing() {
        // Arrange
        meIn(1);
        when(messages.findTopByConversationIdOrderByIdDesc(1)).thenReturn(Optional.empty());

        // Act
        service.markRead(ME, 1);

        // Assert
        verify(participants, never()).markRead(anyLong(), anyLong(), anyLong());
        verifyNoInteractions(events);
    }

    @Test
    void unreadIsTheCountAcrossEveryConversation() {
        // Arrange
        when(messages.countUnread(ME)).thenReturn(4L);

        // Act
        long unread = service.unread(ME);

        // Assert
        assertEquals(4, unread);
    }

    @Test
    void contactsAreThePeopleTheCallerMayWriteTo() {
        // Arrange
        when(people.contacts(ME, "kim")).thenReturn(List.of(sarahPerson));

        // Act
        List<ChatPerson> found = service.contacts(ME, "kim");

        // Assert
        assertEquals(List.of(sarahPerson), found);
    }

    @Test
    void anOpeningMessageGoesIntoTheConversationThePairAlreadyHas() {
        // Arrange
        when(participants.conversationsBetween(ME, SARAH)).thenReturn(List.of(3L));
        savesMessagesAs(14);

        // Act
        ChatMessageEntry sent = service.deliverOpeningMessage(ME, SARAH, "Hello", 40L, NOW);

        // Assert
        assertEquals(3, sent.conversationId());
        assertTrue(sent.mine());
        verify(conversations, never()).save(any());
        verify(conversations).touch(3, NOW);
    }

    @Test
    void anOpeningMessageWithNoConversationOpensOneMarkedWithItsRow() {
        // Arrange
        when(participants.conversationsBetween(ME, SARAH)).thenReturn(List.of());
        when(conversations.save(any(ChatConversation.class))).thenAnswer(call -> {
            ChatConversation saved = call.getArgument(0);
            ReflectionTestUtils.setField(saved, "id", 12L);
            return saved;
        });
        savesMessagesAs(15);

        // Act
        ChatMessageEntry sent = service.deliverOpeningMessage(ME, SARAH, "Hello", 40L, NOW.minusHours(1));

        // Assert
        assertEquals(12, sent.conversationId());
        assertEquals(NOW.minusHours(1), sent.sentAt());
        ArgumentCaptor<ChatConversation> created = ArgumentCaptor.forClass(ChatConversation.class);
        verify(conversations).save(created.capture());
        assertEquals(40L, created.getValue().getLegacyConversationId());
        verify(participants, times(2)).save(any(ChatParticipant.class));
    }

    @Test
    void openingAChatLosingTheRaceReturnsTheConversationTheOtherRequestMade() {
        // Arrange
        ChatOpenRequest request = new ChatOpenRequest(SARAH, null, null);
        when(people.resolve(request)).thenReturn(user(SARAH, "ALUMNI"));
        when(participants.conversationsBetween(ME, SARAH)).thenReturn(List.of()).thenReturn(List.of(9L));
        when(conversations.save(any(ChatConversation.class))).thenThrow(new DataIntegrityViolationException("pair_key"));
        conversationWithSarah(9, NOW, null);

        // Act
        ChatSummary summary = service.open(ME, request);

        // Assert
        assertEquals(9, summary.id());
        verify(participants, never()).save(any(ChatParticipant.class));
    }

    @Test
    void aViolationWithNoConversationToFallBackOnIsNotHidden() {
        // Arrange
        ChatOpenRequest request = new ChatOpenRequest(SARAH, null, null);
        when(people.resolve(request)).thenReturn(user(SARAH, "ALUMNI"));
        when(participants.conversationsBetween(ME, SARAH)).thenReturn(List.of());
        when(conversations.save(any(ChatConversation.class))).thenThrow(new DataIntegrityViolationException("other"));

        // Act and Assert
        assertThrows(DataIntegrityViolationException.class, () -> service.open(ME, request));
    }

    @Test
    void thePairKeyIsTheSameInEitherOrder() {
        // Arrange and Act
        String forward = ChatConversation.pairKey(20, 5);
        String backward = ChatConversation.pairKey(5, 20);

        // Assert
        assertEquals("5:20", forward);
        assertEquals(forward, backward);
    }
}
