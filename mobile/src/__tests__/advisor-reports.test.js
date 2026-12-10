import { Share } from "react-native";
import { fireEvent, screen } from "@testing-library/react-native";
import { ADVISOR, backToRealTimers, json, mockApi, renderApp } from "../testing/renderApp";
import { todayIsoDate } from "../components/advisor/format";

describe("advisor reports", () => {
  afterEach(async () => {
    await backToRealTimers();
  });

  test("reports lists a row per student with their activity", async () => {
    // Arrange
    mockApi({
      "GET /advisor/reports/students": json([
        { id: 3, name: "Morgan Thibodaux", email: "m@tulane.edu", classYear: "Junior", submissions: 2, applications: 4, offers: 1, appointments: 1, conversations: 3, resume: true },
        { id: 4, name: "Riley Boudreaux", email: "r@tulane.edu", classYear: null, submissions: 0, applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
      ]),
    });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Assert
    expect(await screen.findByText("2 submissions · 4 applications · 1 offer · 1 appointment · 3 conversations")).toBeOnTheScreen();
    expect(screen.getByText("Resume on file")).toBeOnTheScreen();
    expect(screen.getByText("No resume")).toBeOnTheScreen();
    expect(screen.getByText("2 accounts")).toBeOnTheScreen();
  });

  test("Export shares the report as the website's CSV, quoting what needs it", async () => {
    // Arrange
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: Share.sharedAction });
    mockApi({
      "GET /advisor/reports/students": json([
        { id: 3, name: "Thibodaux, Morgan", email: "m@tulane.edu", classYear: "Junior", submissions: 2, applications: 4, offers: 1, appointments: 1, conversations: 3, resume: true },
        { id: 4, name: 'Riley "Ri" Boudreaux', email: "r@tulane.edu", classYear: null, submissions: 0, applications: 0, offers: 0, appointments: 0, conversations: 0, resume: false },
      ]),
    });
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Export" }));

    // Assert
    expect(share).toHaveBeenCalledTimes(1);
    expect(share).toHaveBeenCalledWith({
      message:
        "Name,Email,Class year,Submissions,Applications,Offers,Appointments,Conversations,Resume\r\n" +
        '"Thibodaux, Morgan",m@tulane.edu,Junior,2,4,1,1,3,Yes\r\n' +
        '"Riley ""Ri"" Boudreaux",r@tulane.edu,,0,0,0,0,0,No\r\n',
      title: `streetcar-students-${todayIsoDate()}.csv`,
    });
  });

  test("Export is offered but disabled while there are no students", async () => {
    // Arrange
    mockApi({ "GET /advisor/reports/students": json([]) });

    // Act
    await renderApp({ session: ADVISOR, url: "/advisor-records/reports" });

    // Assert
    expect(await screen.findByRole("button", { name: "Export" })).toBeDisabled();
    expect(screen.getByText("No student accounts yet.")).toBeOnTheScreen();
  });
});
