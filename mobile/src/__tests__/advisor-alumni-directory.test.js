import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const JULES = { id: 1, name: "Jules Landry", initials: "JL", gradYear: 2019, school: "Freeman", email: "jules@alumni.tulane.edu", currentRole: "VP, Goldman", city: "New York", studentCount: 2 };
const ADA = { id: 2, name: "Ada Fontenot", initials: "AF", gradYear: 2021, school: "Engineering", currentRole: "Engineer", city: "Austin", studentCount: 0 };

const routes = (alumni) => ({
  "GET /advisor/alumni": json(alumni),
  "GET /advisors/bill/dashboard": json({ alumniRadar: [] }),
  "GET /chat/conversations": json([]),
  "GET /me/character": json(null, 204),
});

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("advisor alumni directory", () => {
  test("the old Alumni Database opens Messages on the Alumni Center", async () => {
    // Arrange
    mockApi(routes([JULES]));

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/alumni" });

    // Assert
    expect(await screen.findByRole("header", { name: "Alumni Center" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/messages");
    expect(screen).toHaveSearchParams({ filter: "alumni" });
  });

  test("the alumni directory draws each alum as an icon labelled with their name", async () => {
    // Arrange
    mockApi(routes([{ ...JULES, character: { peepId: 20, skin: "#e3b394", clothes: "#bfddf3" } }]));

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });

    // Assert
    expect(await screen.findByLabelText("Jules Landry")).toHaveProp("accessibilityRole", "image");
    expect(screen.getByTestId("alumni-icon-figure-skin")).toBeOnTheScreen();
    expect(screen.getByTestId("alumni-icon-figure-clothes")).toBeOnTheScreen();
  });

  test("the alumni directory filters as you type", async () => {
    // Arrange
    mockApi(routes([JULES, ADA]));
    await renderApp({ session: ADVISOR, url: "/advisor/messages?filter=alumni" });
    expect(await screen.findByText("Jules Landry '19")).toBeOnTheScreen();

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Search by firm, role or city"), "austin");

    // Assert
    expect(screen.queryByText("Jules Landry '19")).toBeNull();
    expect(screen.getByText("Ada Fontenot '21")).toBeOnTheScreen();
  });
});
