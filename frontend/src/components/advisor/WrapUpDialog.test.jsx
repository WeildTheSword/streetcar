import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { WrapUpDialog } from "./WrapUpDialog";
import { finishAppointment } from "@/services/huddleService";

vi.mock("@/services/huddleService", () => ({
  fetchHuddle: vi.fn(() => Promise.resolve(null)),
  joinHuddle: vi.fn(),
  leaveHuddle: vi.fn(),
  startHuddle: vi.fn(),
  finishAppointment: vi.fn(),
}));

const at = (hour, minute = 0) => new Date(2026, 11, 7, hour, minute).toISOString();
const NOW = new Date(2026, 11, 7, 12, 14).getTime();
const MICHAEL = { id: 2, studentId: 12, studentName: "Michael Weild", startsAt: at(11, 30), tags: ["Goldman Round 2 prep", "Resume review"] };
const JASMINE = { id: 3, studentId: 13, studentName: "Jasmine L. Okoye", startsAt: at(14), tags: [] };

const renderDialog = (props = {}) =>
  render(<WrapUpDialog open appointment={MICHAEL} nextUp={JASMINE} now={NOW} onBack={() => {}} onFinished={() => {}} {...props} />);

describe("WrapUpDialog", () => {
  beforeEach(() => {
    vi.mocked(finishAppointment).mockReset();
  });

  test("asks for tags, private notes and the next session, and says where Today goes next", () => {
    // Arrange + Act
    renderDialog();

    // Assert
    const dialog = screen.getByRole("dialog", { name: "Wrap up with Michael." });
    expect(within(dialog).getByText("Finish meeting · Today, 11:30 AM to 12:14 PM")).toBeInTheDocument();
    expect(
      within(dialog).getByText("Thirty seconds now saves digging later. This goes on Michael's record, under Sessions."),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Goldman Round 2 prep")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Remove Resume review" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Add a tag")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Notes (only advisors see these)")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Next session (optional)")).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Tags for it")).toBeInTheDocument();
    expect(within(dialog).getByText("Saving ends the huddle. Today moves on to Jasmine at 2:00 PM.")).toBeInTheDocument();
  });

  test("the last meeting of the day just says saving ends the huddle", () => {
    // Arrange + Act
    renderDialog({ nextUp: null });

    // Assert
    expect(screen.getByText("Saving ends the huddle.")).toBeInTheDocument();
  });

  test("Save and finish sends the edited tags, notes and next session, then hands back the result", async () => {
    // Arrange
    const result = { finished: { id: 2 }, next: { id: 30 } };
    vi.mocked(finishAppointment).mockResolvedValue(result);
    const onFinished = vi.fn();
    renderDialog({ onFinished });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Remove Resume review" }));
    fireEvent.change(screen.getByLabelText("Add a tag"), { target: { value: "LBO drill" } });
    fireEvent.keyDown(screen.getByLabelText("Add a tag"), { key: "Enter" });
    fireEvent.change(screen.getByLabelText("Notes (only advisors see these)"), {
      target: { value: "Walked the LBO model twice." },
    });
    fireEvent.change(screen.getByLabelText("Next session (optional)"), { target: { value: "2026-12-14T11:30" } });
    fireEvent.change(screen.getByLabelText("Tags for it"), { target: { value: "Mock technical screen" } });
    fireEvent.click(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    await vi.waitFor(() => expect(onFinished).toHaveBeenCalledWith(result));
    expect(finishAppointment).toHaveBeenCalledWith(2, {
      tags: "Goldman Round 2 prep, LBO drill",
      notes: "Walked the LBO model twice.",
      nextStartsAt: new Date(2026, 11, 14, 11, 30).toISOString(),
      nextTags: "Mock technical screen",
    });
  });

  test("with nothing filled in it sends no notes, no next session and no next tags", async () => {
    // Arrange
    vi.mocked(finishAppointment).mockResolvedValue({ finished: { id: 2 }, next: null });
    renderDialog();

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    await vi.waitFor(() =>
      expect(finishAppointment).toHaveBeenCalledWith(2, {
        tags: "Goldman Round 2 prep, Resume review",
        notes: null,
        nextStartsAt: null,
        nextTags: null,
      }),
    );
  });

  test("a refused save shows the server's message and keeps the dialog open", async () => {
    // Arrange
    vi.mocked(finishAppointment).mockRejectedValue(
      Object.assign(new Error("Bad Request"), { status: 400, body: { message: "Pick a time in the future." } }),
    );
    const onFinished = vi.fn();
    renderDialog({ onFinished });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save and finish" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Pick a time in the future.");
    expect(onFinished).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  test("Back to the huddle closes it without saving", () => {
    // Arrange
    const onBack = vi.fn();
    renderDialog({ onBack });

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Back to the huddle" }));

    // Assert
    expect(onBack).toHaveBeenCalled();
    expect(finishAppointment).not.toHaveBeenCalled();
  });
});
