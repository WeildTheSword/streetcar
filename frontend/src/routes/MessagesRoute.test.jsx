import { fireEvent, render, screen } from "@testing-library/react";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { MessagesRoute } from "./MessagesRoute";
import { useAuth } from "@/auth/useAuth";

vi.mock("@/auth/useAuth");
vi.mock("@/pages/MessagesPage", async () => {
  const { useParams } = await import("react-router-dom");
  return {
    MessagesPage: function MessagesPage() {
      const { conversationId } = useParams();
      return `Messages page${conversationId ? ` (thread ${conversationId})` : ""}`;
    },
  };
});
vi.mock("@/pages/StudentAlumniPage", () => ({ StudentAlumniPage: () => "Student alumni page" }));
vi.mock("@/pages/AlumniDirectoryPage", () => ({ AlumniDirectoryPage: () => "Advisor alumni page" }));

const signedInAs = (role) => useAuth.mockReturnValue({ session: { role }, logout: vi.fn() });

const renderAt = (url) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Link to="/messages/alumni">Open alumni</Link>
      <Routes>
        <Route path="/messages" element={<MessagesRoute />} />
        <Route path="/messages/alumni" element={<MessagesRoute />} />
        <Route path="/messages/advisors" element={<MessagesRoute />} />
        <Route path="/messages/students" element={<MessagesRoute />} />
        <Route path="/messages/:conversationId" element={<MessagesRoute />} />
      </Routes>
    </MemoryRouter>,
  );

describe("MessagesRoute", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test.each([
    ["STUDENT", "/messages/alumni", "Student alumni page"],
    ["STUDENT", "/messages?in=alumni", "Student alumni page"],
    ["ADVISOR", "/messages/alumni", "Advisor alumni page"],
    ["ADVISOR", "/messages?in=alumni", "Advisor alumni page"],
    ["ALUMNI", "/messages/alumni", "Messages page"],
    ["STUDENT", "/messages", "Messages page"],
    ["STUDENT", "/messages/advisors", "Messages page"],
    ["ADVISOR", "/messages/students", "Messages page"],
    ["ADVISOR", "/messages?in=students", "Messages page"],
    ["STUDENT", "/messages?in=nonsense", "Messages page"],
    ["STUDENT", "/messages/12", "Messages page (thread 12)"],
    ["STUDENT", "/messages/12?in=alumni", "Messages page (thread 12)"],
    ["ADVISOR", "/messages/7?in=alumni", "Messages page (thread 7)"],
  ])("a %s at %s sees the %s", (role, url, page) => {
    // Arrange
    signedInAs(role);

    // Act
    renderAt(url);

    // Assert
    expect(screen.getByText(page)).toBeInTheDocument();
  });

  test("choosing the Alumni filter swaps the inbox for the student alumni page", () => {
    // Arrange
    signedInAs("STUDENT");
    renderAt("/messages");
    expect(screen.getByText("Messages page")).toBeInTheDocument();

    // Act
    fireEvent.click(screen.getByRole("link", { name: "Open alumni" }));

    // Assert
    expect(screen.getByText("Student alumni page")).toBeInTheDocument();
    expect(screen.queryByText("Messages page")).not.toBeInTheDocument();
  });
});
