package com.streetcar.backend.config;

import com.streetcar.backend.service.DirectorySeeder;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class DemoAccountSeederTest {
    private DirectorySeeder directory;
    private DemoAccountSeeder seeder;

    @BeforeEach
    void setUp() {
        directory = mock(DirectorySeeder.class);
        seeder = new DemoAccountSeeder(directory);
    }

    @Test
    void theDirectoryIsSeededAtStartup() {
        // Act
        seeder.run(null);

        // Assert
        verify(directory).ensureDirectory();
    }

    @Test
    void aDirectoryThatCannotBeSeededDoesNotStopTheStart() {
        // Arrange
        doThrow(new DataIntegrityViolationException("role check")).when(directory).ensureDirectory();

        // Act + Assert
        assertDoesNotThrow(() -> seeder.run(null));
    }
}
