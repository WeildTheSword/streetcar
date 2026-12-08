import { render, screen } from "@testing-library/react-native";
import { AlumniIcon, fallbackPeep } from "../components/character/AlumniIcon";
import { FACE_SIDE } from "../components/character/FaceFigure";
import { PEEP_IDS } from "../components/character/palette";

describe("AlumniIcon", () => {
  test("is a round image labelled with the name, tinted with the alumnus's colours", async () => {
    // Arrange
    const character = { peepId: 20, skin: "#e3b394", clothes: "#bfddf3" };

    // Act
    await render(<AlumniIcon name="David Chen" id={7} character={character} size={34} />);

    // Assert
    const icon = screen.getByLabelText("David Chen");
    expect(icon).toHaveStyle({ width: 34, height: 34, borderRadius: 17 });
    expect(screen.getByTestId("alumni-icon-figure")).toBeOnTheScreen();
    // drawing 20 is cut at its own face square, (38, 28)
    const k = 34 / FACE_SIDE;
    expect(screen.getByTestId("alumni-icon-figure")).toHaveStyle({
      position: "absolute",
      left: -38 * k,
      top: -28 * k,
      height: 324 * k,
    });
    expect(screen.getByTestId("alumni-icon-figure-skin")).toBeOnTheScreen();
    expect(screen.getByTestId("alumni-icon-figure-clothes")).toBeOnTheScreen();
  });

  test("with no character it draws the same untinted drawing every time", async () => {
    // Arrange
    const first = await render(<AlumniIcon name="Sarah Goldberg" id={12} character={null} />);
    const firstId = screen.getByTestId("alumni-icon-figure").props.nativeID;
    await first.unmount();

    // Act
    await render(<AlumniIcon name="Sarah Goldberg" id={12} character={null} />);

    // Assert
    expect(screen.getByTestId("alumni-icon-figure").props.nativeID).toBe(firstId);
    expect(firstId).toBe(String(fallbackPeep(12, "Sarah Goldberg")));
    expect(screen.queryByTestId("alumni-icon-figure-skin")).toBeNull();
    expect(screen.queryByTestId("alumni-icon-figure-clothes")).toBeNull();
  });

  test("picks the fallback from the id, or from the name when there is no id", () => {
    // Arrange
    const byId = fallbackPeep(3, "Anyone");

    // Act
    const sameId = fallbackPeep(3, "Someone Else");
    const byName = fallbackPeep(undefined, "Anna Chen");

    // Assert
    expect(sameId).toBe(byId);
    expect(byName).toBe(fallbackPeep(null, "Anna Chen"));
    expect(PEEP_IDS).toContain(byName);
  });
});
