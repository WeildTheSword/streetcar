import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

describe("advisor alumni directory", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("the alumni directory shows each alum's email beside their school", async () => {
    // Arrange
    mockApi({
      "GET /advisor/alumni": json([
        { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", email: "jules@alumni.tulane.edu", currentRole: "VP, Goldman", city: "New York", studentCount: 2 },
      ]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });

    // Assert
    expect(await screen.findByText("Freeman · jules@alumni.tulane.edu")).toBeOnTheScreen();
  });

  test("the alumni directory draws each alum as an icon labelled with their name", async () => {
    // Arrange
    mockApi({
      "GET /advisor/alumni": json([
        { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", currentRole: "VP, Goldman", city: "New York", studentCount: 2, character: { peepId: 20, skin: "#e3b394", clothes: "#bfddf3" } },
      ]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });

    // Assert
    expect(await screen.findByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
    expect(screen.getByTestId("alumni-icon-figure-skin")).toBeOnTheScreen();
    expect(screen.getByTestId("alumni-icon-figure-clothes")).toBeOnTheScreen();
  });

  test("the alumni directory filters as you type", async () => {
    // Arrange
    mockApi({
      "GET /advisor/alumni": json([
        { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", currentRole: "VP, Goldman", city: "New York", studentCount: 2 },
        { id: 2, name: "Ada Fontenot", initials: "AF", gradYear: 2021, school: "Engineering", currentRole: "Engineer", city: "Austin", studentCount: 0 },
      ]),
    });
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });
    expect(await screen.findByText("Jules Landry '19")).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search name, school, role or city"), "austin");

    // Assert
    expect(screen.queryByText("Jules Landry '19")).toBeNull();
    expect(screen.getByText("Ada Fontenot '21")).toBeOnTheScreen();
    expect(screen.getByText("1 of 2")).toBeOnTheScreen();
  });
});
