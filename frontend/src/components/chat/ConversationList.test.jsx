import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, test } from "vitest";
import { ConversationList } from "./ConversationList";

const anna = { userId: 4, name: "Anna Chen", role: "ALUMNI", subtitle: "Goldman Sachs", character: null };
const bill = { userId: 9, name: "Bill Hudlow", role: "ADVISOR", subtitle: "Your advisor", character: null };
const summary = (id, other, extra = {}) => ({
  id,
  other,
  lastMessage: { id: id * 10, conversationId: id, mine: false, body: `Hello from ${other.name}.`, sentAt: "2026-12-07T15:00:00Z" },
  unreadCount: 0,
  updatedAt: "2026-12-07T15:00:00Z",
  ...extra,
});

function Where() {
  const { pathname, search } = useLocation();
  return <p data-testid="where">{pathname + search}</p>;
}

const renderList = (props) =>
  render(
    <MemoryRouter initialEntries={["/messages"]}>
      <Routes>
        <Route path="*" element={<><ConversationList {...props} /><Where /></>} />
      </Routes>
    </MemoryRouter>,
  );

describe("ConversationList", () => {
  test("shows each conversation with its unread dot and marks an advisor", () => {
    // Arrange
    const conversations = [summary(1, anna, { unreadCount: 2 }), summary(2, bill)];

    // Act
    renderList({ conversations, activeId: null });

    // Assert
    expect(screen.getByText("Anna Chen")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "2 unread" })).toBeInTheDocument();
    expect(screen.getByText("Advisor", { selector: "[data-slot=role-tag]" })).toBeInTheDocument();
    expect(screen.getByText("Hello from Bill Hudlow.")).toBeInTheDocument();
  });

  test("opening a conversation keeps the filter it was chosen under", () => {
    // Arrange
    renderList({ conversations: [summary(1, anna)], activeId: null, filter: "alumni" });

    // Act
    fireEvent.click(screen.getByRole("link", { name: /Anna Chen/ }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent("/messages/1?in=alumni");
  });

  test("without a filter the link is the plain thread address", () => {
    // Arrange
    renderList({ conversations: [summary(3, bill)], activeId: null });

    // Act
    fireEvent.click(screen.getByRole("link", { name: /Bill Hudlow/ }));

    // Assert
    expect(screen.getByTestId("where")).toHaveTextContent(/^\/messages\/3$/);
  });

  test("says so when there are no conversations", () => {
    // Arrange / Act
    renderList({ conversations: [], activeId: null });

    // Assert
    expect(screen.getByText("No conversations yet. Choose New message to start one.")).toBeInTheDocument();
  });
});
