import { render, screen } from "@testing-library/react-native";
import { ChatAvatar } from "../components/chat/ChatAvatar";
import { FACE_SIDE } from "../components/character/FaceFigure";

describe("ChatAvatar", () => {
  test("cuts a person's character to the face inside the round frame", async () => {
    // Arrange
    const person = { name: "Ana Perez", userId: 4, character: { peepId: 20, skin: "#e3b394", clothes: null } };

    // Act
    await render(<ChatAvatar person={person} size={40} />);

    // Assert
    // drawing 20 is cut at its own face square, (38, 28)
    const k = 40 / FACE_SIDE;
    expect(screen.getByLabelText("Ana Perez")).toHaveStyle({ width: 40, height: 40, borderRadius: 20, overflow: "hidden" });
    expect(screen.getByTestId("alumni-icon-figure")).toHaveStyle({ left: -38 * k, top: -28 * k });
  });

  test("a student with no character still shows their initials", async () => {
    // Arrange
    const person = { name: "Ana Perez", role: "STUDENT", character: null };

    // Act
    await render(<ChatAvatar person={person} />);

    // Assert
    expect(screen.getByText("AP")).toBeOnTheScreen();
    expect(screen.queryByTestId("alumni-icon-figure")).toBeNull();
  });
});
