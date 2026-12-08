import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CharacterPage } from "./CharacterPage";
import { useAuth } from "@/auth/useAuth";
import { CLOTHES_SWATCHES, PEEP_IDS, SKIN_SWATCHES } from "@/components/character/palette";
import { saveCharacter } from "@/services/characterService";

vi.mock("@/auth/useAuth");
vi.mock("@/services/characterService", () => ({
  fetchCharacter: vi.fn(),
  saveCharacter: vi.fn(),
}));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/character"]}>
      <Routes>
        <Route path="/character" element={<CharacterPage />} />
        <Route path="/onboarding" element={<p>All aboard.</p>} />
        <Route path="/" element={<p>Your own side.</p>} />
      </Routes>
    </MemoryRouter>,
  );

describe("CharacterPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ session: { token: "header.payload.signature", role: "STUDENT" } });
  });

  test("renders the phone's character maker: a person chosen, and every skin and clothes colour", () => {
    // Arrange: nothing beyond the signed-in session

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { name: "Make your character." })).toBeInTheDocument();
    const people = within(screen.getByRole("radiogroup", { name: "Person" })).getAllByRole("radio");
    expect(people).toHaveLength(PEEP_IDS.length);
    expect(people.filter((radio) => radio.getAttribute("aria-checked") === "true")).toHaveLength(1);
    expect(within(screen.getByRole("radiogroup", { name: "Skin" })).getAllByRole("radio")).toHaveLength(
      SKIN_SWATCHES.length,
    );
    expect(within(screen.getByRole("radiogroup", { name: "Clothes" })).getAllByRole("radio")).toHaveLength(
      CLOTHES_SWATCHES.length,
    );
    expect(screen.getByRole("button", { name: "This is me" })).toBeEnabled();
  });

  test("the person and colours picked are saved, and This is me takes a student on to onboarding", async () => {
    // Arrange
    saveCharacter.mockImplementation(async (character) => character);
    renderPage();

    // Act
    fireEvent.click(screen.getByRole("radio", { name: "Person 3" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Skin" })).getByRole("radio", { name: "Honey" }));
    fireEvent.click(within(screen.getByRole("radiogroup", { name: "Clothes" })).getByRole("radio", { name: "Mint" }));
    fireEvent.click(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByText("All aboard.")).toBeInTheDocument();
    expect(saveCharacter).toHaveBeenCalledWith({ peepId: PEEP_IDS[2], skin: "#e3b394", clothes: "#bfe8cf" });
  });

  test("a student reads the student copy: Before you board, and the street line", () => {
    // Arrange: a signed-in student

    // Act
    renderPage();

    // Assert
    expect(screen.getByText("Before you board")).toBeInTheDocument();
    expect(screen.getByText("Pick someone from the street and colour them in. This is you in Streetcar.")).toBeInTheDocument();
    expect(screen.queryByText("Before your first student")).not.toBeInTheDocument();
  });

  test("an advisor reads the advisor copy from advisor frame 02", () => {
    // Arrange
    useAuth.mockReturnValue({ session: { token: "header.payload.signature", role: "ADVISOR" } });

    // Act
    renderPage();

    // Assert
    expect(screen.getByRole("heading", { name: "Make your character." })).toBeInTheDocument();
    expect(screen.getByText("Before your first student")).toBeInTheDocument();
    expect(
      screen.getByText("Students see this face when you message them and in their sessions."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Before you board")).not.toBeInTheDocument();
  });

  test("an advisor's This is me goes to their own side, not onboarding", async () => {
    // Arrange
    useAuth.mockReturnValue({ session: { token: "header.payload.signature", role: "ADVISOR" } });
    saveCharacter.mockImplementation(async (character) => character);
    renderPage();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByText("Your own side.")).toBeInTheDocument();
    expect(screen.queryByText("All aboard.")).not.toBeInTheDocument();
  });

  test("a character that cannot be saved says so and stays to try again", async () => {
    // Arrange
    saveCharacter.mockRejectedValue(new Error("offline"));
    renderPage();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "This is me" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Your character could not be saved. Try again.");
    await waitFor(() => expect(screen.getByRole("button", { name: "This is me" })).toBeEnabled());
    expect(screen.queryByText("All aboard.")).not.toBeInTheDocument();
  });
});
