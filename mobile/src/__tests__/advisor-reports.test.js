import { Share } from "react-native";
import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { ROSTER_COLUMNS, toCsv } from "../components/advisor/csv";
import { todayIsoDate } from "../components/advisor/format";

const ROWS = [
  { id: 3, name: "Thibodaux, Morgan", email: "m@tulane.edu", classYear: "Junior", submissions: 2, applications: 4, offers: 1, appointments: 1, conversations: 3, resume: true },
  { id: 4, name: 'Riley "Ri" Boudreaux', email: "r@tulane.edu", classYear: null, submissions: 0, applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
];

describe("the roster's CSV", () => {
  afterEach(async () => {
    await backToRealTimers();
    jest.restoreAllMocks();
  });

  test("ROSTER_COLUMNS carries the website's nine headers, in order", () => {
    // Arrange
    const rows = [ROWS[0]];

    // Act
    const csv = toCsv(ROSTER_COLUMNS, rows);

    // Assert
    expect(csv).toBe(
      "Name,Email,Class year,Profiles,Applications,Offers,Sessions,Conversations,Resume\r\n" +
        '"Thibodaux, Morgan",m@tulane.edu,Junior,2,4,1,1,3,Yes\r\n',
    );
  });

  test("Download CSV shares every student, whatever the search shows, quoting what needs it", async () => {
    // Arrange
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction });
    mockApi({ "GET /advisor/reports/students": json(ROWS) });
    await renderApp({ session: ADVISOR, url: "/advisor/students" });
    await screen.findByText("Thibodaux, Morgan");
    await fireEvent.changeText(screen.getByLabelText("Search name or email"), "riley");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Download CSV" }));

    // Assert
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      message:
        "Name,Email,Class year,Profiles,Applications,Offers,Sessions,Conversations,Resume\r\n" +
        '"Thibodaux, Morgan",m@tulane.edu,Junior,2,4,1,1,3,Yes\r\n' +
        '"Riley ""Ri"" Boudreaux",r@tulane.edu,,0,0,0,0,0,No\r\n',
      title: `streetcar-students-${todayIsoDate()}.csv`,
    });
  });

  test("Download CSV is a 44 pt icon button", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Assert
    const button = await screen.findByRole("button", { name: "Download CSV" });
    expect(button).toHaveStyle({ minWidth: 44, minHeight: 44 });
    expect(button).toBeEnabled();
  });

  test("Download CSV is offered but disabled while there are no students", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json([]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/students" });

    // Assert
    expect(await screen.findByText("No student accounts yet.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Download CSV" })).toBeDisabled();
  });
});

describe("the old advisor addresses", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("Reports now opens the Students roster", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json(ROWS) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Assert
    expect(await screen.findByText("Thibodaux, Morgan")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/students");
    expect(screen).toHaveSearchParams({ tab: "roster" });
  });

  test("the old Profiles tab now opens Students on Profiles", async () => {
    // Arrange
    mockApi({ "GET /submissions": json([]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor/profiles" });

    // Assert
    expect(await screen.findByText("EVERY ACADEMIC PROFILE, NEWEST FIRST.")).toBeOnTheScreen();
    expect(screen).toHavePathname("/advisor/students");
    expect(screen).toHaveSearchParams({ tab: "profiles" });
  });
});
