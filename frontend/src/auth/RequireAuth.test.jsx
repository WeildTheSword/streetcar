import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { AuthContext } from "@/auth/authContext";
import { RequireAuth } from "@/auth/RequireAuth";

// Supabase's tokens all claim the role "authenticated", so only the session's own role counts.
const TOKEN = `e30.${btoa(JSON.stringify({ sub: "1", role: "authenticated" })).replace(/=+$/, "")}.signature`;

const renderAt = (path, session) =>
  render(
    <AuthContext.Provider value={{ session }}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/sign-in" element={<p>Sign-in page</p>} />
          <Route path="/onboarding" element={<p>Onboarding page</p>} />
          <Route path="/account" element={<p>Account page</p>} />
          <Route path="/messages" element={<p>Messages page</p>} />
          <Route element={<RequireAuth />}>
            <Route path="/profiles" element={<p>Profiles page</p>} />
          </Route>
          <Route element={<RequireAuth role="STUDENT" />}>
            <Route path="/student" element={<p>Student page</p>} />
          </Route>
          <Route element={<RequireAuth role="ADVISOR" />}>
            <Route path="/advisor" element={<p>Advisor page</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  );

describe("RequireAuth", () => {
  test("sends someone who is not signed in to sign-in", () => {
    // Arrange + Act
    renderAt("/profiles", null);

    // Assert
    expect(screen.getByText("Sign-in page")).toBeInTheDocument();
  });

  test("lets any signed-in user through when no role is required", () => {
    // Arrange + Act
    renderAt("/profiles", { token: TOKEN, role: "STUDENT", onboarded: true });

    // Assert
    expect(screen.getByText("Profiles page")).toBeInTheDocument();
  });

  test("routes by the session's role, not the one its token claims", () => {
    // Arrange
    const session = { token: TOKEN, role: "STUDENT", onboarded: true };

    // Act
    renderAt("/advisor", session);

    // Assert
    expect(screen.getByText("Student page")).toBeInTheDocument();
  });

  test("lets an advisor reach the advisor page", () => {
    // Arrange + Act
    renderAt("/advisor", { token: TOKEN, role: "ADVISOR" });

    // Assert
    expect(screen.getByText("Advisor page")).toBeInTheDocument();
  });

  test("holds a student who has not onboarded at onboarding", () => {
    // Arrange + Act
    renderAt("/student", { token: TOKEN, role: "STUDENT", onboarded: false });

    // Assert
    expect(screen.getByText("Onboarding page")).toBeInTheDocument();
  });

  test.each(["/advisor", "/student"])("sends an alum who reaches %s to Messages, their home", (path) => {
    // Arrange + Act
    renderAt(path, { token: TOKEN, role: "ALUMNI", onboarded: true });

    // Assert
    expect(screen.getByText("Messages page")).toBeInTheDocument();
  });
});
