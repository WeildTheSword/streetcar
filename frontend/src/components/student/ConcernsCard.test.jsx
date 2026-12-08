import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ConcernsCard } from "./ConcernsCard";
import { MIC_DENIED } from "@/hooks/useVoiceRecorder";
import { fetchVoiceAvailability, proposeConcernsFromVoice, saveConcerns } from "@/services/studentService";

vi.mock("@/services/studentService");

const SAVED = [
  { title: "The technical screen", detail: "I froze on an LBO walk-through.", tone: "rose" },
  { title: "Rent in New York", detail: "No family help with the move.", tone: "amber" },
];

const CONSENT = "Your recording is sent to a transcription service to be written out and summarized. It is not kept.";

let recorders;
let tracks;

class FakeMediaRecorder {
  constructor(stream) {
    this.stream = stream;
    this.state = "inactive";
    this.mimeType = "audio/webm";
    recorders.push(this);
  }

  start() {
    this.state = "recording";
  }

  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["recorded"], { type: "audio/webm" }) });
    this.onstop?.();
  }
}

class FakeAudioContext {
  decodeAudioData() {
    return Promise.resolve({ duration: 1 });
  }

  close() {}
}

class FakeOfflineAudioContext {
  constructor(channels, length) {
    this.length = length;
    this.destination = {};
  }

  createBufferSource() {
    return { connect: () => {}, start: () => {} };
  }

  startRendering() {
    return Promise.resolve({ getChannelData: () => new Float32Array(this.length) });
  }
}

/** A browser with a microphone and audio contexts, all fakes: nothing records or decodes for real. */
function fakeBrowserAudio({ getUserMedia } = {}) {
  recorders = [];
  tracks = [{ stop: vi.fn() }];
  vi.stubGlobal("MediaRecorder", FakeMediaRecorder);
  Object.defineProperty(navigator, "mediaDevices", {
    configurable: true,
    value: { getUserMedia: getUserMedia ?? vi.fn().mockResolvedValue({ getTracks: () => tracks }) },
  });
  vi.stubGlobal("AudioContext", FakeAudioContext);
  vi.stubGlobal("OfflineAudioContext", FakeOfflineAudioContext);
  if (!Blob.prototype.arrayBuffer) {
    Blob.prototype.arrayBuffer = function arrayBuffer() {
      return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsArrayBuffer(this);
      });
    };
  }
}

describe("ConcernsCard", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    fetchVoiceAvailability.mockResolvedValue({ available: false });
    saveConcerns.mockImplementation((rows) => Promise.resolve(rows));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
    delete navigator.mediaDevices;
  });

  test("shows the saved concerns as the phone does, title in bold", async () => {
    // Arrange and Act
    render(<ConcernsCard concerns={SAVED} />);

    // Assert
    expect(screen.getByText("On your mind")).toBeInTheDocument();
    expect(screen.queryByText("What's on your mind")).not.toBeInTheDocument();
    expect(screen.getByText("The technical screen.").tagName).toBe("B");
    expect(screen.getByText(/No family help with the move/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument();
    await waitFor(() => expect(fetchVoiceAvailability).toHaveBeenCalled());
  });

  test("with nothing saved it invites the student to talk it through or type it out", () => {
    // Arrange and Act
    render(<ConcernsCard concerns={[]} />);

    // Assert
    expect(screen.getByText("Nothing yet. Talk it through or type it out.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Type it out" })).toBeInTheDocument();
  });

  test("editing, adding and removing concerns saves the whole list through PUT /me/concerns", async () => {
    // Arrange
    render(<ConcernsCard concerns={SAVED} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    // Act
    fireEvent.change(screen.getByLabelText("Concern 1 title"), { target: { value: "  The Goldman screen " } });
    fireEvent.click(screen.getByRole("button", { name: "Remove concern 2" }));
    fireEvent.click(screen.getByRole("button", { name: "Add a concern" }));
    fireEvent.change(screen.getByLabelText("Concern 2 title"), { target: { value: "Consulting fallback" } });
    fireEvent.change(screen.getByLabelText("Concern 2 detail"), { target: { value: "Keep MBB warm or not." } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(saveConcerns).toHaveBeenCalledWith([
      { title: "The Goldman screen", detail: "I froze on an LBO walk-through." },
      { title: "Consulting fallback", detail: "Keep MBB warm or not." },
    ]);
    expect(await screen.findByText("Consulting fallback.")).toBeInTheDocument();
    expect(screen.queryByText("Rent in New York.")).not.toBeInTheDocument();
    expect(screen.queryByRole("form", { name: "Edit your concerns" })).not.toBeInTheDocument();
  });

  test("a concern with a title but no detail is not saved", () => {
    // Arrange
    render(<ConcernsCard concerns={[]} />);
    fireEvent.click(screen.getByRole("button", { name: "Type it out" }));

    // Act
    fireEvent.change(screen.getByLabelText("Concern 1 title"), { target: { value: "Rent" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(screen.getByRole("alert")).toHaveTextContent("Each concern needs a title and a detail.");
    expect(saveConcerns).not.toHaveBeenCalled();
  });

  test("cancelling keeps what was saved, and six is the most", () => {
    // Arrange
    render(<ConcernsCard concerns={SAVED} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    // Act
    for (let i = 0; i < 4; i += 1) fireEvent.click(screen.getByRole("button", { name: "Add a concern" }));

    // Assert
    expect(screen.getByRole("button", { name: "6 is the most" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByText("Rent in New York.")).toBeInTheDocument();
    expect(saveConcerns).not.toHaveBeenCalled();
  });

  test("a failed save says why and keeps the editor open", async () => {
    // Arrange
    saveConcerns.mockRejectedValue(new Error("Keep it to 6 concerns or fewer."));
    render(<ConcernsCard concerns={SAVED} />);
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("Keep it to 6 concerns or fewer.");
    expect(screen.getByRole("form", { name: "Edit your concerns" })).toBeInTheDocument();
  });

  test("the mic is hidden when the server has no voice set up, or cannot say", async () => {
    // Arrange
    fetchVoiceAvailability.mockRejectedValue(new Error("down"));

    // Act
    render(<ConcernsCard concerns={SAVED} />);

    // Assert
    await waitFor(() => expect(fetchVoiceAvailability).toHaveBeenCalled());
    expect(screen.queryByRole("button", { name: "Talk it through" })).not.toBeInTheDocument();
    expect(screen.queryByText(CONSENT)).not.toBeInTheDocument();
  });

  test("talking it through records, converts to a 16 kHz WAV, uploads, and puts the proposal in the editor", async () => {
    // Arrange
    fakeBrowserAudio();
    fetchVoiceAvailability.mockResolvedValue({ available: true });
    let finish;
    proposeConcernsFromVoice.mockImplementation(
      () => new Promise((resolve) => {
        finish = resolve;
      }),
    );
    render(<ConcernsCard concerns={[]} />);
    expect(await screen.findByText(CONSENT)).toBeInTheDocument();

    // Act: record, then stop
    fireEvent.click(screen.getByRole("button", { name: "Talk it through" }));
    expect(await screen.findByRole("timer")).toHaveTextContent("Recording 0:00 of 5:00");
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({ audio: true });
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    // Assert: the upload is under way, then its proposal is ready to edit
    expect(await screen.findByRole("status")).toHaveTextContent("Listening back and summarizing");
    await waitFor(() => expect(proposeConcernsFromVoice).toHaveBeenCalledTimes(1));
    const sent = proposeConcernsFromVoice.mock.calls[0][0];
    expect(sent.type).toBe("audio/wav");
    expect(new DataView(await sent.arrayBuffer()).getUint32(24, true)).toBe(16000);
    expect(tracks[0].stop).toHaveBeenCalled();
    await act(async () => {
      finish({
        transcript: "I am worried about rent.",
        concerns: [{ title: "Rent in New York", detail: "No family help with the move.", tone: "rose" }],
      });
    });
    expect(screen.getByText("Here is what we heard. Change anything, then save.")).toBeInTheDocument();
    expect(screen.getByLabelText("Concern 1 title")).toHaveValue("Rent in New York");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(saveConcerns).toHaveBeenCalledWith([{ title: "Rent in New York", detail: "No family help with the move." }]);
    expect(await screen.findByText("Rent in New York.")).toBeInTheDocument();
  });

  test("recording stops by itself at five minutes", async () => {
    // Arrange
    vi.useFakeTimers({ shouldAdvanceTime: true });
    fakeBrowserAudio();
    fetchVoiceAvailability.mockResolvedValue({ available: true });
    proposeConcernsFromVoice.mockResolvedValue({ transcript: "x", concerns: [{ title: "T", detail: "D" }] });
    render(<ConcernsCard concerns={[]} />);
    fireEvent.click(await screen.findByRole("button", { name: "Talk it through" }));
    await screen.findByRole("timer");

    // Act
    await act(async () => {
      vi.advanceTimersByTime(300_000);
    });

    // Assert
    await waitFor(() => expect(proposeConcernsFromVoice).toHaveBeenCalledTimes(1));
    expect(recorders[0].state).toBe("inactive");
  });

  test("a blocked microphone says how to allow it and sends nothing", async () => {
    // Arrange
    fakeBrowserAudio({
      getUserMedia: vi.fn().mockRejectedValue(Object.assign(new Error("denied"), { name: "NotAllowedError" })),
    });
    fetchVoiceAvailability.mockResolvedValue({ available: true });
    render(<ConcernsCard concerns={SAVED} />);

    // Act
    fireEvent.click(await screen.findByRole("button", { name: "Talk it through" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent(MIC_DENIED);
    expect(proposeConcernsFromVoice).not.toHaveBeenCalled();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
  });

  test("a recording the server could not use says why and leaves the saved concerns alone", async () => {
    // Arrange
    fakeBrowserAudio();
    fetchVoiceAvailability.mockResolvedValue({ available: true });
    proposeConcernsFromVoice.mockRejectedValue(
      new Error("We did not catch any concerns in that recording. Try again, or type them out."),
    );
    render(<ConcernsCard concerns={SAVED} />);
    fireEvent.click(await screen.findByRole("button", { name: "Talk it through" }));
    await screen.findByRole("timer");

    // Act
    fireEvent.click(screen.getByRole("button", { name: "Stop" }));

    // Assert
    expect(await screen.findByRole("alert")).toHaveTextContent("We did not catch any concerns");
    expect(within(screen.getByText("Rent in New York.").parentElement).getByText(/No family help/)).toBeInTheDocument();
  });
});
