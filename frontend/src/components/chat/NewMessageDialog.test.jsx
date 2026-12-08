import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { NewMessageDialog } from "./NewMessageDialog";
import { searchContacts } from "@/services/chatService";

vi.mock("@/services/chatService");
vi.mock("@/hooks/useCharacter", () => ({ useCharacter: () => null }));

const ada = { userId: 2, name: "Ada Lovelace", role: "STUDENT", subtitle: "Freeman '27", character: null };
const anna = { userId: 4, name: "Anna Chen", role: "ALUMNI", subtitle: "Goldman Sachs", character: null };

describe("NewMessageDialog", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("New message opens the search, and picking a person hands them over", async () => {
    // Arrange
    searchContacts.mockResolvedValue([ada, anna]);
    const onPick = vi.fn().mockResolvedValue(undefined);
    render(<NewMessageDialog onPick={onPick} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "New message" }));
    fireEvent.click(await screen.findByRole("button", { name: /Anna Chen/ }));

    // Assert
    expect(screen.getByRole("textbox", { name: "Search people" })).toBeInTheDocument();
    await waitFor(() => expect(onPick).toHaveBeenCalledWith(anna));
  });

  test("a search with no match says so", async () => {
    // Arrange
    searchContacts.mockResolvedValue([]);
    render(<NewMessageDialog onPick={vi.fn()} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "New message" }));

    // Assert
    expect(await screen.findByText("No one matches that search.")).toBeInTheDocument();
  });

  test("introducing a student: prefilled to the alum, picks only students, and sends the intro line", async () => {
    // Arrange
    searchContacts.mockResolvedValue([ada, anna]);
    const onIntroduce = vi.fn().mockResolvedValue(undefined);
    const onOpenChange = vi.fn();
    render(<NewMessageDialog open onOpenChange={onOpenChange} introduceTo={anna} onIntroduce={onIntroduce} />);
    const studentButton = await screen.findByRole("button", { name: /Ada Lovelace/ });
    const searchBox = screen.getByRole("textbox", { name: "Search students" });
    const alumAsPick = screen.queryByRole("button", { name: /Anna Chen/ });

    // Act
    fireEvent.click(studentButton);
    fireEvent.click(screen.getByRole("button", { name: "Send introduction" }));

    // Assert
    expect(searchBox).toHaveAttribute("placeholder", "Search students");
    expect(alumAsPick).toBeNull();
    expect(screen.getByText("To Anna Chen")).toBeInTheDocument();
    expect(screen.getByText("I would like to introduce Ada Lovelace.")).toBeInTheDocument();
    await waitFor(() => expect(onIntroduce).toHaveBeenCalledWith(ada, "I would like to introduce Ada Lovelace."));
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
