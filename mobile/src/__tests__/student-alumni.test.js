import { screen } from "@testing-library/react-native";
import { STUDENT, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { openStream } from "../lib/chatStream";

jest.unmock("../lib/chatApi");
jest.mock("../lib/chatStream", () => ({ openStream: jest.fn() }));

const ALUMNI = [
  { id: 7, name: "Sarah Kim", initials: "SK", school: "Freeman", gradYear: 2019, currentRole: "Associate", city: "New York", status: "reply", statusLabel: "Replied", snippet: "Happy to chat." },
  { id: 8, name: "Rachel Wu", initials: "RW", school: "Newcomb", gradYear: 2021, currentRole: "Analyst", city: "Chicago", status: null, statusLabel: null, snippet: null },
];

const routes = (alumni = ALUMNI) => ({
  "GET /me/alumni": json(alumni),
  "GET /chat/conversations": json([]),
  "GET /me/character": json(null, 204),
});

beforeEach(() => {
  openStream.mockImplementation(() => () => {});
});
afterEach(async () => {
  await backToRealTimers();
});

describe("student alumni page", () => {
  test("the old Alumni page opens Messages on the Alumni Center", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/alumni" });

    // Assert
    expect(await screen.findByRole("header", { name: "Alumni Center" })).toBeOnTheScreen();
    expect(screen).toHavePathname("/student/messages");
    expect(screen).toHaveSearchParams({ filter: "alumni" });
  });

  test("lists each alum with where the conversation stands", async () => {
    // Arrange
    mockApi(routes());

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });

    // Assert
    expect(await screen.findByText("Sarah Kim '19")).toBeOnTheScreen();
    expect(screen.getByText("Replied")).toBeOnTheScreen();
    expect(screen.getByText("Happy to chat.")).toBeOnTheScreen();
    expect(screen.getByText("Rachel Wu '21")).toBeOnTheScreen();
    expect(screen.getByText("Analyst · Newcomb · Chicago")).toBeOnTheScreen();
  });

  test("each alum is an icon labelled with their name, tinted with their character", async () => {
    // Arrange
    const sarah = { ...ALUMNI[0], character: { peepId: 13, skin: "#cf9a7a", clothes: null } };
    mockApi(routes([sarah, ALUMNI[1]]));

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });

    // Assert
    const icon = await screen.findByLabelText("Sarah Kim");
    expect(icon).toHaveProp("accessibilityRole", "image");
    expect(screen.getByLabelText("Rachel Wu")).toBeOnTheScreen();
    expect(screen.getAllByTestId("alumni-icon-figure-skin")).toHaveLength(1);
  });

  test("with no alumni yet, says so", async () => {
    // Arrange
    mockApi(routes([]));

    // Act
    await renderApp({ session: STUDENT, url: "/student/messages?filter=alumni" });

    // Assert
    expect(await screen.findByText("No alumni on Streetcar yet.")).toBeOnTheScreen();
  });
});
