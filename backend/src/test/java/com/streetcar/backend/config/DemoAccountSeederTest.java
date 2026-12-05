package com.streetcar.backend.config;

import com.streetcar.backend.service.AuthService;
import com.streetcar.backend.service.DirectorySeeder;
import com.streetcar.backend.service.SupabaseAccountLinker;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;
import org.springframework.dao.DataIntegrityViolationException;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class DemoAccountSeederTest {
    private AuthService auth;
    private DirectorySeeder directory;
    private SupabaseAccountLinker linker;
    private DemoAccountSeeder seeder;

    @BeforeEach
    void setUp() {
        auth = mock(AuthService.class);
        directory = mock(DirectorySeeder.class);
        linker = mock(SupabaseAccountLinker.class);
        seeder = new DemoAccountSeeder(auth, directory, linker);
    }

    @Test
    void accountsAreLinkedOnceEveryOneIsSeeded() {
        // Act
        seeder.run(null);

        // Assert
        InOrder order = inOrder(auth, directory, linker);
        order.verify(auth).ensureDemoAccounts();
        order.verify(directory).ensureDirectory("bill.hudlow@tulane.edu");
        order.verify(linker).linkAll();
    }

    @Test
    void aDirectoryThatCannotBeSeededStillLeavesTheDemoAccountsLinked() {
        // Arrange
        doThrow(new DataIntegrityViolationException("role check")).when(directory).ensureDirectory(any());

        // Act
        seeder.run(null);

        // Assert
        verify(linker).linkAll();
    }
}
