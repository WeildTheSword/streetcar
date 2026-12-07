import { fireEvent, screen } from "@testing-library/react-native";
import { STUDENT, json, mockApi, renderApp } from "../testing/renderApp";

const ALUMNI = [
  { id: 7, name: "Sarah Kim", initials: "SK", school: "Freeman", gradYear: 2019, currentRole: "Associate", city: "New York", status: "reply", statusLabel: "Replied", snippet: "Happy to chat." },
  { id: 8, name: "Rachel Wu", initials: "RW", school: "Newcomb", gradYear: 2021, currentRole: "Analyst", city: "Chicago", status: null, statusLabel: null, snippet: null },
];

describe("student alumni page", () => {
  test("lists each alum with where the conversation stands", async () => {
    // Arrange
    mockApi({ "GET /me/alumni": json(ALUMNI) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/alumni" });

    // Assert
    expect(await screen.findByText("Sarah Kim '19")).toBeOnTheScreen();
    expect(screen.getByText("Replied")).toBeOnTheScreen();
    expect(screen.getByText("Happy to chat.")).toBeOnTheScreen();
    expect(screen.getByText("2 alumni · talking to 1")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Back to the portal" })).toBeOnTheScreen();
  });

  test("each alum is an icon labelled with their name, tinted with their character", async () => {
    // Arrange
    const sarah = { ...ALUMNI[0], character: { peepId: 13, skin: "#cf9a7a", clothes: null } };
    mockApi({ "GET /me/alumni": json([sarah, ALUMNI[1]]) });

    // Act
    await renderApp({ session: STUDENT, url: "/student-records/alumni" });

    // Assert
    const icon = await screen.findByLabelText("Sarah Kim");
    expect(icon).toHaveProp("accessibilityRole", "image");
    expect(screen.getByLabelText("Rachel Wu")).toBeOnTheScreen();
    expect(screen.getAllByTestId("alumni-icon-figure-skin")).toHaveLength(1);
  });

  test("Reach out sends the message and shows the new conversation", async () => {
    // Arrange
    let sent = false;
    const fetch = mockApi({
      "GET /me/alumni": () =>
        json(sent ? [ALUMNI[0], { ...ALUMNI[1], status: "sent", statusLabel: "Sent", snippet: "Hello Rachel" }] : ALUMNI),
      "POST /me/alumni/8/conversations": () => {
        sent = true;
        return json({}, 201);
      },
    });
    await renderApp({ session: STUDENT, url: "/student-records/alumni" });
    await fireEvent.press(await screen.findByRole("button", { name: "Reach out" }));

    // Act
    await fireEvent.changeText(screen.getByPlaceholderText("Introduce yourself and say what you would like to learn."), "Hello Rachel");
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));

    // Assert
    expect(await screen.findByText("Sent")).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(
      "http://api.test/me/alumni/8/conversations",
      expect.objectContaining({ method: "POST", body: JSON.stringify({ message: "Hello Rachel" }) }),
    );
  });

  test("an empty message is refused before it is sent", async () => {
    // Arrange
    mockApi({ "GET /me/alumni": json(ALUMNI) });
    await renderApp({ session: STUDENT, url: "/student-records/alumni" });
    await fireEvent.press(await screen.findByRole("button", { name: "Reach out" }));

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Send" }));

    // Assert
    expect(await screen.findByText("Write a message first.")).toBeOnTheScreen();
  });
});
