package com.streetcar.backend.config;

import com.streetcar.backend.service.ChatBackfill;
import com.streetcar.backend.service.DirectorySeeder;
import com.streetcar.backend.service.InProgressScheduleBackfill;
import com.streetcar.backend.service.SupabaseAccountLinker;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.dao.DataIntegrityViolationException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class DemoAccountSeederTest {
    private DirectorySeeder directory;
    private SupabaseAccountLinker linker;
    private ChatBackfill chat;
    private InProgressScheduleBackfill inProgress;
    private DemoAccountSeeder seeder;

    @BeforeEach
    void setUp() {
        directory = mock(DirectorySeeder.class);
        linker = mock(SupabaseAccountLinker.class);
        chat = mock(ChatBackfill.class);
        inProgress = mock(InProgressScheduleBackfill.class);
        seeder = new DemoAccountSeeder(directory, linker, chat, inProgress);
    }

    @Test
    void theSeededPeopleAreLinkedOnceTheDirectoryIsSeeded() {
        // Act
        seeder.run(null);

        // Assert
        InOrder order = inOrder(directory, linker, chat, inProgress);
        order.verify(directory).ensureDirectory();
        order.verify(linker).linkAll();
        order.verify(chat).run();
        order.verify(inProgress).run();
    }

    @Test
    void conversationsThatCannotBeCopiedIntoChatDoNotStopTheStart() {
        // Arrange
        doThrow(new DataIntegrityViolationException("no chat tables")).when(chat).run();

        // Act + Assert
        assertDoesNotThrow(() -> seeder.run(null));
    }

    @Test
    void schedulesThatCannotBeSyncedDoNotStopTheStart() {
        // Arrange
        doThrow(new DataIntegrityViolationException("no synced table")).when(inProgress).run();

        // Act + Assert
        assertDoesNotThrow(() -> seeder.run(null));
    }

    @Test
    void aDirectoryThatCannotBeSeededDoesNotStopTheStart() {
        // Arrange
        doThrow(new DataIntegrityViolationException("role check")).when(directory).ensureDirectory();

        // Act + Assert
        assertDoesNotThrow(() -> seeder.run(null));
        verify(linker).linkAll();
    }
}
