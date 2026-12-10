import { fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";

/* Today > Activity (A22) at 10:48 AM on Dec 7, 2026 (the phone's local time). Names are fixtures. */
const NOW = new Date(2026, 11, 7, 10, 48);
const at = (h, m) => new Date(2026, 11, 7, h, m).toISOString();

const LOGS = [
  { type: "signup", actor: "Riley Boudreaux", detail: "Created a student account.", at: at(10, 45) },
  { type: "resume", actor: "Morgan Thibodaux", detail: "Uploaded a resume PDF.", at: at(9, 48) },
];

const openActivity = async (url = "/advisor?view=activity") => {
  jest.useFakeTimers({ now: NOW });
  mockApi({ "GET /advisor/logs": json(LOGS), "GET /me/huddle": json(null, 204) });
  await renderApp({ session: ADVISOR, url });
  await screen.findByText("Created a student account.");
};

describe("the advisor's Activity", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("Activity shows inline under the views: each event with its kind, how long ago and when", async () => {
    // Arrange
    await openActivity();

    // Act
    const list = screen.getByTestId("activity-list");

    // Assert
    expect(screen).toHavePathname("/advisor");
    expect(within(screen.getByTestId("today-views")).getByRole("button", { name: "Activity" })).toBeSelected();
    expect(screen.getByText("ACTIVITY.")).toBeOnTheScreen();
    expect(screen.getByText("THE LAST 50 THINGS THAT HAPPENED.")).toBeOnTheScreen();
    expect(within(list).getByText("2 events")).toBeOnTheScreen();
    expect(within(list).getByText("Riley Boudreaux")).toBeOnTheScreen();
    expect(within(list).getByText("Sign-up")).toBeOnTheScreen();
    expect(within(list).getByText("3 min ago · Dec 7, 10:45 AM")).toBeOnTheScreen();
    expect(within(list).getByText("1 h ago · Dec 7, 9:48 AM")).toBeOnTheScreen();
  });

  test("the kind filters scroll sideways, and one keeps only its kind", async () => {
    // Arrange
    await openActivity();
    const filters = screen.getByTestId("activity-filters");
    expect(filters).toHaveProp("horizontal", true);

    // Act
    await fireEvent.press(within(filters).getByRole("button", { name: "Resume" }));

    // Assert
    expect(within(filters).getByRole("button", { name: "Resume" })).toBeSelected();
    expect(within(filters).getByRole("button", { name: "Resume" })).toHaveStyle({ minHeight: 44 });
    expect(screen.queryByText("Created a student account.")).toBeNull();
    expect(screen.getByText("Uploaded a resume PDF.")).toBeOnTheScreen();
    expect(screen.getByText("1 of 2 events")).toBeOnTheScreen();
  });

  test("the old logs page opens Activity under Today", async () => {
    // Arrange and Act
    await openActivity("/advisor-records/logs");

    // Assert
    await waitFor(() => expect(screen).toHavePathname("/advisor"));
    expect(screen).toHaveSearchParams({ view: "activity" });
  });
});
