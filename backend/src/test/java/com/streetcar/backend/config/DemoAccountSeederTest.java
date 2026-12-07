package com.streetcar.backend.config;

import com.streetcar.backend.service.DirectorySeeder;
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
    private DemoAccountSeeder seeder;

    @BeforeEach
    void setUp() {
        directory = mock(DirectorySeeder.class);
        linker = mock(SupabaseAccountLinker.class);
        seeder = new DemoAccountSeeder(directory, linker);
    }

    @Test
    void theSeededPeopleAreLinkedOnceTheDirectoryIsSeeded() {
        // Act
        seeder.run(null);

        // Assert
        InOrder order = inOrder(directory, linker);
        order.verify(directory).ensureDirectory();
        order.verify(linker).linkAll();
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
