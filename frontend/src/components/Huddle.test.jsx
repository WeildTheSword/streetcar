import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Huddle } from "./Huddle";
import { AuthContext } from "@/auth/authContext";
import { fetchHuddle, joinHuddle, leaveHuddle } from "@/services/huddleService";

// The service is mocked for every test in setupTests.js; these set its answers.

/** Renders the huddle for someone signed in with this role. */
const show = (ui, role = "STUDENT") =>
  render(
    <AuthContext.Provider value={{ session: { role, token: `${role}-token` } }}>{ui}</AuthContext.Provider>,
  );

const person = (overrides) => ({
  id: 1,
  name: "Bill Hudlow",
  initials: "BH",
  role: "ADVISOR",
  character: null,
  joined: false,
  ...overrides,
});

const huddle = ({ youJoined = false, withJoined = false } = {}) => ({
  appointmentId: 40,
  startsAt: "2026-12-06T10:00:00-06:00",
  endsAt: "2026-12-06T10:30:00-06:00",
  you: person({ id: 5, name: "Morgan Thibodaux", initials: "MT", role: "STUDENT", joined: youJoined }),
  with: person({ joined: withJoined, character: { peepId: 13, skin: "#e3b394", clothes: null } }),
});

describe("Huddle", () => {
  beforeEach(() => {
    vi.mocked(fetchHuddle).mockReset().mockResolvedValue(null);
    vi.mocked(joinHuddle).mockReset().mockResolvedValue(null);
    vi.mocked(leaveHuddle).mockReset().mockResolvedValue(null);
  });

  it("renders nothing when no appointment is under way", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(null);

    // Act
    const { container } = show(<Huddle />);

    // Assert
    await waitFor(() => expect(fetchHuddle).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("names the session and shows the other person once they are in", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddle({ withJoined: true }));

    // Act
    show(<Huddle />);

    // Assert
    expect(await screen.findByRole("region", { name: "Huddle" })).toBeInTheDocument();
    expect(screen.getByText("Your session with Bill Hudlow")).toBeInTheDocument();
    expect(screen.getByText("Bill Hudlow")).toBeInTheDocument();
    expect(screen.getByTestId("huddle-character")).toHaveAttribute("data-peep", "13");
    expect(screen.getByTestId("huddle-character").style.left).toMatch(/^-24\.418/);
    expect(screen.getByTestId("huddle-character").style.top).toMatch(/^-6\.976/);
    expect(screen.getByRole("button", { name: "Join huddle" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mute" })).not.toBeInTheDocument();
  });

  it("an alum reads the huddle too, sees the banner and can join", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddle({ withJoined: true }));

    // Act
    show(<Huddle />, "ALUMNI");

    // Assert
    expect(await screen.findByRole("region", { name: "Huddle" })).toBeInTheDocument();
    expect(fetchHuddle).toHaveBeenCalled();
    expect(screen.getByText("Your session with Bill Hudlow")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Join huddle" })).toBeInTheDocument();
  });

  it("reads nothing for someone signed out", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddle({ withJoined: true }));

    // Act
    render(<Huddle />);

    // Assert
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(fetchHuddle).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Huddle" })).not.toBeInTheDocument();
  });

  it("says nobody has joined while the room is empty", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddle());

    // Act
    show(<Huddle />);

    // Assert
    expect(await screen.findByText("Nobody has joined yet")).toBeInTheDocument();
    expect(screen.queryAllByTestId("huddle-person")).toHaveLength(0);
  });

  it("joins, mutes and leaves through the API", async () => {
    // Arrange
    fetchHuddle.mockResolvedValue(huddle({ withJoined: true }));
    joinHuddle.mockResolvedValue(huddle({ youJoined: true, withJoined: true }));
    leaveHuddle.mockResolvedValue(huddle({ withJoined: true }));
    show(<Huddle />);

    // Act: join
    fireEvent.click(await screen.findByRole("button", { name: "Join huddle" }));

    // Assert
    await waitFor(() => expect(joinHuddle).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("button", { name: "Leave" })).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Huddle" })).toHaveAttribute("data-live");

    // Act: mute
    fireEvent.click(screen.getByRole("button", { name: "Mute" }));

    // Assert
    expect(screen.getByRole("button", { name: "Unmute" })).toHaveAttribute("aria-pressed", "true");

    // Act: leave
    fireEvent.click(screen.getByRole("button", { name: "Leave" }));

    // Assert
    await waitFor(() => expect(leaveHuddle).toHaveBeenCalledTimes(1));
    expect(await screen.findByRole("button", { name: "Join huddle" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Unmute" })).not.toBeInTheDocument();
  });

  it("shows the other person arriving on a later read", async () => {
    // Arrange
    fetchHuddle.mockResolvedValueOnce(huddle()).mockResolvedValue(huddle({ withJoined: true }));

    // Act
    show(<Huddle pollMs={300} />);

    // Assert
    expect(await screen.findByText("Nobody has joined yet")).toBeInTheDocument();
    expect(await screen.findByText("Bill Hudlow", {}, { timeout: 3000 })).toBeInTheDocument();
    expect(fetchHuddle.mock.calls.length).toBeGreaterThan(1);
  });

  describe("as the meeting pill on Today", () => {
    const advisorHuddle = ({ youJoined = false, withJoined = true } = {}) => ({
      appointmentId: 40,
      startsAt: "2026-12-07T11:30:00-06:00",
      endsAt: "2026-12-07T12:00:00-06:00",
      you: person({ id: 1, joined: youJoined }),
      with: person({ id: 5, name: "Michael Weild", initials: "MW", role: "STUDENT", joined: withJoined }),
    });

    it("names who is here, when it started, and offers Join huddle and Finish meeting", async () => {
      // Arrange
      fetchHuddle.mockResolvedValue(advisorHuddle());

      // Act
      show(<Huddle variant="pill" onFinish={() => {}} />, "ADVISOR");

      // Assert
      const pill = await screen.findByRole("region", { name: "Huddle" });
      expect(pill).toHaveAttribute("data-variant", "pill");
      expect(screen.getByText("Michael is here")).toBeInTheDocument();
      expect(screen.getByText(/^Session under way since \d{1,2}:\d{2} [AP]M$/)).toBeInTheDocument();
      expect(screen.getByRole("timer", { name: /^Live \d{2}:\d{2}:\d{2}$/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Join huddle" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Finish meeting" })).toBeInTheDocument();
    });

    it("says it is waiting while the other person has not joined", async () => {
      // Arrange
      fetchHuddle.mockResolvedValue(advisorHuddle({ withJoined: false }));

      // Act
      show(<Huddle variant="pill" />, "ADVISOR");

      // Assert
      expect(await screen.findByText("Waiting for Michael")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Finish meeting" })).not.toBeInTheDocument();
    });

    it("Finish meeting hands the huddle to the page, and joining shows Mute, More and Leave", async () => {
      // Arrange
      const onFinish = vi.fn();
      fetchHuddle.mockResolvedValue(advisorHuddle());
      joinHuddle.mockResolvedValue(advisorHuddle({ youJoined: true }));
      show(<Huddle variant="pill" onFinish={onFinish} />, "ADVISOR");

      // Act
      fireEvent.click(await screen.findByRole("button", { name: "Join huddle" }));
      await screen.findByRole("button", { name: "Leave" });
      fireEvent.click(screen.getByRole("button", { name: "Finish meeting" }));

      // Assert
      expect(screen.getByRole("button", { name: "Mute" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "More options" })).toBeInTheDocument();
      expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ appointmentId: 40 }));
    });

    it("while the pill is on the page, the shell's banner steps aside so the huddle shows once", async () => {
      // Arrange
      fetchHuddle.mockResolvedValue(advisorHuddle());

      // Act
      show(
        <>
          <Huddle />
          <Huddle variant="pill" />
        </>,
        "ADVISOR",
      );

      // Assert
      expect(await screen.findByRole("region", { name: "Huddle" })).toHaveAttribute("data-variant", "pill");
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(screen.getAllByRole("region", { name: "Huddle" })).toHaveLength(1);
    });

    it("shows a huddle the page just started without waiting for the next read, and reports it", async () => {
      // Arrange
      const onChange = vi.fn();
      fetchHuddle.mockResolvedValue(null);
      const view = show(<Huddle variant="pill" onChange={onChange} />, "ADVISOR");
      await waitFor(() => expect(fetchHuddle).toHaveBeenCalled());

      // Act
      view.rerender(
        <AuthContext.Provider value={{ session: { role: "ADVISOR", token: "ADVISOR-token" } }}>
          <Huddle variant="pill" onChange={onChange} adopt={{ huddle: advisorHuddle({ youJoined: true }) }} />
        </AuthContext.Provider>,
      );

      // Assert
      expect(await screen.findByText("Michael is here")).toBeInTheDocument();
      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ appointmentId: 40 }));
    });
  });
});
