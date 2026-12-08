import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { StartHuddleButton } from "./StartHuddleButton";
import { startHuddle } from "@/services/huddleService";
import { HttpError } from "@/services/httpClient";

vi.mock("@/services/huddleService");

describe("StartHuddleButton", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  test("renders a Start huddle button", () => {
    // Arrange / Act
    render(<StartHuddleButton userId={7} />);

    // Assert
    expect(screen.getByRole("button", { name: "Start huddle" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Start huddle" })).toHaveTextContent("Start huddle");
  });

  test("as an icon it keeps the name for screen readers but shows no words", () => {
    // Arrange / Act
    render(<StartHuddleButton userId={7} size="icon" />);

    // Assert
    const button = screen.getByRole("button", { name: "Start huddle" });
    expect(button).toHaveAttribute("aria-label", "Start huddle");
    expect(button).not.toHaveTextContent("Start huddle");
  });

  test("starts the huddle with the person and hands it on", async () => {
    // Arrange
    const huddle = { appointmentId: 41, with: { name: "Chris Boudreaux" } };
    startHuddle.mockResolvedValue(huddle);
    const onStarted = vi.fn();
    render(<StartHuddleButton userId={7} onStarted={onStarted} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(startHuddle).toHaveBeenCalledWith(7);
    await waitFor(() => expect(onStarted).toHaveBeenCalledWith(huddle));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  test("is disabled while the request is in flight", async () => {
    // Arrange
    let finish;
    startHuddle.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    render(<StartHuddleButton userId={7} />);
    const button = screen.getByRole("button", { name: "Start huddle" });

    // Act
    fireEvent.click(button);

    // Assert
    expect(button).toBeDisabled();
    finish({ appointmentId: 41 });
    await waitFor(() => expect(button).toBeEnabled());
  });

  test("shows the server's message under the button when a session is already under way", async () => {
    // Arrange
    startHuddle.mockRejectedValue(new HttpError(409, { message: "Finish the session under way first." }));
    const onStarted = vi.fn();
    render(<StartHuddleButton userId={7} onStarted={onStarted} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Finish the session under way first.");
    expect(onStarted).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Start huddle" })).toBeEnabled();
  });

  test("shows a plain message when the server could not be reached", async () => {
    // Arrange
    startHuddle.mockRejectedValue(new Error("Unable to reach the server."));
    render(<StartHuddleButton userId={7} />);

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Start huddle" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not start the huddle. Please try again.");
  });
});
