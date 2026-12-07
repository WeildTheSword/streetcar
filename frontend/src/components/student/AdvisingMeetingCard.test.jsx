import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AdvisingMeetingCard } from "./AdvisingMeetingCard";
import { fetchMyAppointments } from "@/services/studentService";
import { openConversation } from "@/services/chatService";

vi.mock("@/services/studentService");
vi.mock("@/services/chatService");

// 9:14:52 on December 7, local time: 2 h 15 min 8 s before an 11:30 meeting.
const NOW = new Date(2026, 11, 7, 9, 14, 52);
const at = (hour, minute, day = 7) => new Date(2026, 11, day, hour, minute).toISOString();

const meeting = (overrides = {}) => ({
  id: 9,
  withId: 1,
  withName: "Bill Hudlow",
  withCharacter: null,
  startsAt: at(11, 30),
  tags: [],
  ...overrides,
});

const renderCard = async (appointments) => {
  fetchMyAppointments.mockResolvedValue(appointments);
  const view = render(
    <MemoryRouter initialEntries={["/student"]}>
      <Routes>
        <Route path="/student" element={<AdvisingMeetingCard />} />
        <Route path="/messages/:id" element={<p>Thread opened</p>} />
      </Routes>
    </MemoryRouter>,
  );
  // let the appointments arrive
  await act(async () => {});
  return view;
};

describe("AdvisingMeetingCard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    // Fake only the clock and the interval, so promises still settle on their own.
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  test("shows who the meeting is with, when and where, and the time left", async () => {
    // Arrange / Act
    await renderCard([meeting()]);

    // Assert
    expect(screen.getByRole("region", { name: "Your next advising meeting" })).toBeInTheDocument();
    expect(screen.getByText("Meet Bill at 11:30 AM")).toBeInTheDocument();
    expect(screen.getByText("today in Goldring-Woldenberg 340")).toBeInTheDocument();
    expect(screen.getByRole("timer")).toHaveAccessibleName("Starts in 02:15:08");
    expect(screen.getAllByTestId("flip-digit").map((d) => d.textContent).join("")).toBe("021508");
    // no character: the initials stand in
    expect(screen.getByText("BH")).toBeInTheDocument();
  });

  test("counts down every second and flips only the digit that changed", async () => {
    // Arrange
    await renderCard([meeting()]);

    // Act
    act(() => vi.advanceTimersByTime(1000));

    // Assert
    expect(screen.getByRole("timer")).toHaveAccessibleName("Starts in 02:15:07");
    const digits = screen.getAllByTestId("flip-digit");
    expect(digits[5]).toHaveTextContent("7");
    expect(digits[5]).toHaveClass("meeting-flip");
    expect(digits[0]).not.toHaveClass("meeting-flip");
  });

  test("the Message button opens the chat with the advisor's account", async () => {
    // Arrange
    vi.useRealTimers();
    openConversation.mockResolvedValue({ id: 12 });
    await renderCard([meeting({ startsAt: new Date(Date.now() + 60 * 60 * 1000).toISOString() })]);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Message Bill" }));

    // Assert
    expect(openConversation).toHaveBeenCalledWith({ userId: 1 });
    expect(await screen.findByText("Thread opened")).toBeInTheDocument();
  });

  test("shows Now, not a negative time, once the meeting has started", async () => {
    // Arrange
    vi.setSystemTime(new Date(2026, 11, 7, 11, 40));

    // Act
    await renderCard([meeting()]);

    // Assert
    expect(screen.getByRole("timer")).toHaveAccessibleName("Under way now");
    expect(screen.getByText("Now")).toBeInTheDocument();
    expect(screen.queryByTestId("flip-digit")).not.toBeInTheDocument();
  });

  test("picks the soonest meeting still to come and names a later day", async () => {
    // Arrange
    const past = meeting({ id: 1, withName: "Ann Old", startsAt: at(8, 0) });
    const later = meeting({ id: 2, withName: "Dana Late", startsAt: at(10, 0, 9) });
    const soon = meeting({ id: 3, withName: "Cal Soon", startsAt: at(14, 0, 8) });

    // Act
    await renderCard([past, later, soon]);

    // Assert
    expect(screen.getByText("Meet Cal at 2:00 PM")).toBeInTheDocument();
    expect(screen.getByText("tomorrow in Goldring-Woldenberg 340")).toBeInTheDocument();
  });

  test("hides the button when the advisor has no account to message", async () => {
    // Arrange / Act
    await renderCard([meeting({ withId: null })]);

    // Assert
    expect(screen.getByText("Meet Bill at 11:30 AM")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  test("shows nothing when no meeting is booked or the last one is over", async () => {
    // Arrange / Act
    const { container, unmount } = await renderCard([]);

    // Assert
    expect(container).toBeEmptyDOMElement();
    unmount();

    // Arrange / Act: one that finished this morning
    const over = await renderCard([meeting({ startsAt: at(8, 0) })]);

    // Assert
    expect(over.container).toBeEmptyDOMElement();
  });

  test("the pill goes once the meeting is over, and stops its clock when it unmounts", async () => {
    // Arrange
    vi.setSystemTime(new Date(2026, 11, 7, 11, 59, 59));
    const { unmount } = await renderCard([meeting()]);
    expect(screen.getByText("Now")).toBeInTheDocument();

    // Act
    act(() => vi.advanceTimersByTime(1000));

    // Assert
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
