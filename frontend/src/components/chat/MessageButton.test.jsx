import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { MessageButton } from "./MessageButton";
import { openConversation } from "@/services/chatService";

vi.mock("@/services/chatService");

const renderButton = (props) =>
  render(
    <MemoryRouter initialEntries={["/somewhere"]}>
      <Routes>
        <Route path="/somewhere" element={<MessageButton {...props} />} />
        <Route path="/messages/:id" element={<p>Thread opened</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("MessageButton", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("renders a Message button", () => {
    // Arrange / Act
    renderButton({ studentId: 4 });

    // Assert
    expect(screen.getByRole("button", { name: "Message" })).toBeEnabled();
  });

  test("opens the conversation with the id it was given and goes to the thread", async () => {
    // Arrange
    openConversation.mockResolvedValue({ id: 12 });
    renderButton({ alumnusId: 7 });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Message" }));

    // Assert
    expect(openConversation).toHaveBeenCalledWith({ alumnusId: 7 });
    expect(await screen.findByText("Thread opened")).toBeInTheDocument();
  });

  test("says so when the conversation could not be opened", async () => {
    // Arrange
    openConversation.mockRejectedValue(new Error("no"));
    renderButton({ userId: 3 });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Message" }));

    // Assert
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Could not open the chat."));
  });
});
