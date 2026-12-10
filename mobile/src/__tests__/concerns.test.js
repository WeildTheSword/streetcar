import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Audio from "expo-audio";
import { File } from "expo-file-system";
import { ConcernsCard } from "../components/student/Concerns";
import { recordingOptions, voiceErrorMessage } from "../lib/voiceRecording";
import { setAuthToken } from "../lib/api";
import { backToRealTimers, json, mockApi } from "../testing/renderApp";

const SAVED = [
  { title: "Goldman Round 2", detail: "Unsure how to prepare." },
  { title: "Modeling test", detail: "I have not done one under time." },
];
const PROPOSED = [{ title: "Networking", detail: "I do not know who to email first." }];

const body = (init) => JSON.parse(init.body);
const calls = (fetchMock, method, path) =>
  fetchMock.mock.calls.filter(([url, init]) => init.method === method && url === `http://api.test${path}`);

/* Jest's FormData is Node's, which would refuse a file part that is not a Blob; this records what was appended */
class RecordingFormData {
  parts = [];
  append(name, value) {
    this.parts.push({ name, value });
  }
}
const realFormData = globalThis.FormData;

beforeEach(() => {
  globalThis.FormData = RecordingFormData;
  setAuthToken("student-token");
});
afterEach(() => {
  globalThis.FormData = realFormData;
});

async function open(routes) {
  const fetchMock = mockApi({ "GET /me/concerns": json(SAVED), "GET /me/voice": json({ available: false }), ...routes });
  await render(<ConcernsCard concerns={[]} />);
  await screen.findByText("Goldman Round 2.");
  return fetchMock;
}

describe("On your mind", () => {
  test("shows the student's saved concerns under On your mind, with Edit", async () => {
    // Arrange, Act
    await open({});

    // Assert
    expect(screen.getByText("On your mind")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Edit" })).toBeOnTheScreen();
    expect(screen.getByText("Goldman Round 2.")).toBeOnTheScreen();
    expect(screen.getByText("Modeling test.")).toBeOnTheScreen();
    expect(screen.getAllByTestId("concern")).toHaveLength(2);
  });

  test("says what to do when nothing is saved", async () => {
    // Arrange
    mockApi({ "GET /me/concerns": json([]), "GET /me/voice": json({ available: false }) });

    // Act
    await render(<ConcernsCard concerns={[]} />);

    // Assert
    expect(await screen.findByText("Nothing yet. Talk it through or type it out.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Type it out" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
  });

  test("Type it out opens the editor in the card on one empty concern", async () => {
    // Arrange
    mockApi({ "GET /me/concerns": json([]), "GET /me/voice": json({ available: false }) });
    await render(<ConcernsCard concerns={[]} />);

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Type it out" }));

    // Assert
    expect(screen.getByLabelText("Concern 1 title")).toHaveProp("value", "");
    expect(screen.getByLabelText("Concern 1 detail")).toHaveProp("value", "");
    expect(screen.queryByLabelText("Concern 2 title")).toBeNull();
    expect(screen.queryByRole("button", { name: "Type it out" })).toBeNull();
  });

  test("Cancel closes the editor and keeps what was saved", async () => {
    // Arrange
    const fetchMock = await open({});
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
    await fireEvent.changeText(screen.getByLabelText("Concern 1 title"), "Something else");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Cancel" }));

    // Assert
    expect(screen.queryByLabelText("Concern 1 title")).toBeNull();
    expect(screen.getByText("Goldman Round 2.")).toBeOnTheScreen();
    expect(calls(fetchMock, "PUT", "/me/concerns")).toHaveLength(0);
  });

  test("editing a concern and saving puts all of them and shows the answer", async () => {
    // Arrange
    const fetchMock = await open({
      "PUT /me/concerns": (init) => json(body(init).concerns),
    });
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));

    // Act
    await fireEvent.changeText(await screen.findByLabelText("Concern 1 title"), "Goldman Round 3");
    await fireEvent.press(screen.getByRole("button", { name: "Remove concern 2" }));
    await fireEvent.press(screen.getByRole("button", { name: "Add a concern" }));
    await fireEvent.changeText(screen.getByLabelText("Concern 2 title"), "Visa");
    await fireEvent.changeText(screen.getByLabelText("Concern 2 detail"), "Do I need sponsorship?");
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Goldman Round 3.")).toBeOnTheScreen();
    expect(body(calls(fetchMock, "PUT", "/me/concerns")[0][1])).toEqual({
      concerns: [
        { title: "Goldman Round 3", detail: "Unsure how to prepare." },
        { title: "Visa", detail: "Do I need sponsorship?" },
      ],
    });
    expect(screen.queryByText("Modeling test.")).toBeNull();
    expect(screen.queryByLabelText("Concern 1 title")).toBeNull();
  });

  test("a concern with a title and no detail is not sent", async () => {
    // Arrange
    const fetchMock = await open({});
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Add a concern" }));
    await fireEvent.changeText(screen.getByLabelText("Concern 3 title"), "Half done");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Each concern needs a title and a detail.")).toBeOnTheScreen();
    expect(calls(fetchMock, "PUT", "/me/concerns")).toHaveLength(0);
  });

  test("the sixth concern is the last that can be added, and the fields stop at their limits", async () => {
    // Arrange
    mockApi({
      "GET /me/concerns": json(Array.from({ length: 6 }, (_, i) => ({ title: `T${i}`, detail: `D${i}` }))),
      "GET /me/voice": json({ available: false }),
    });
    await render(<ConcernsCard concerns={[]} />);
    await screen.findByText("T5.");

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));

    // Assert
    expect(await screen.findByRole("button", { name: "6 is the most" })).toBeDisabled();
    expect(screen.getByLabelText("Concern 1 title").props.maxLength).toBe(60);
    expect(screen.getByLabelText("Concern 1 detail").props.maxLength).toBe(300);
  });

  test("a failed save keeps the editor open and says so", async () => {
    // Arrange
    await open({ "PUT /me/concerns": json({ message: "Titles can be 60 characters at most." }, 400) });
    await fireEvent.press(screen.getByRole("button", { name: "Edit" }));

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Save" }));

    // Assert
    expect(await screen.findByText("Titles can be 60 characters at most.")).toBeOnTheScreen();
    expect(screen.getByLabelText("Concern 1 title")).toBeOnTheScreen();
  });
});

describe("talking it through", () => {
  test("the microphone and the consent note are not there when the server cannot transcribe", async () => {
    // Arrange, Act
    await open({});

    // Assert
    expect(screen.queryByRole("button", { name: "Talk it through" })).toBeNull();
    expect(screen.queryByText(/transcription service/)).toBeNull();
  });

  test("the microphone is not there when the voice check fails", async () => {
    // Arrange
    mockApi({ "GET /me/concerns": json(SAVED) });

    // Act
    await render(<ConcernsCard concerns={[]} />);
    await screen.findByText("Goldman Round 2.");

    // Assert
    expect(screen.queryByRole("button", { name: "Talk it through" })).toBeNull();
  });

  async function openWithVoice(routes = {}) {
    return open({ "GET /me/voice": json({ available: true }), ...routes });
  }

  test("record, stop, upload, then review the proposed concerns and save them", async () => {
    // Arrange
    const record = jest.spyOn(Audio.useAudioRecorder(), "record");
    let finish;
    const fetchMock = await openWithVoice({
      "POST /me/voice/concerns": () => new Promise((resolve) => (finish = resolve)),
      "PUT /me/concerns": (init) => json(body(init).concerns),
    });
    expect(screen.getByText("Your recording is sent to a transcription service to be written out and summarized. It is not kept.")).toBeOnTheScreen();

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Talk it through" }));
    expect(await screen.findByLabelText("Recording, 0:00")).toHaveTextContent("Recording 0:00 of 5:00");
    await fireEvent.press(screen.getByRole("button", { name: "Stop recording" }));

    // Assert: it waits for the summary, and sends the recording as an expo-file-system File
    expect(await screen.findByText("Listening back and summarizing")).toBeOnTheScreen();
    expect(record).toHaveBeenCalled();
    const [, init] = calls(fetchMock, "POST", "/me/voice/concerns")[0];
    expect(init.headers.Authorization).toBe("Bearer student-token");
    expect(init.headers["Content-Type"]).toBeUndefined();
    const sent = Object.fromEntries(init.body.parts.map((p) => [p.name, p.value]));
    expect(sent.file).toBeInstanceOf(File);
    expect(sent.file.uri).toBe("file:///cache/Audio/concerns.m4a");

    // Act: the summary arrives and opens the editor, unsaved
    await act(async () => finish(json({ transcript: "I do not know who to email.", concerns: PROPOSED })));
    expect(await screen.findByDisplayValue("Networking")).toBeOnTheScreen();
    expect(screen.getByText("Here is what we heard. Change anything, then save.")).toBeOnTheScreen();
    expect(calls(fetchMock, "PUT", "/me/concerns")).toHaveLength(0);
    await fireEvent.press(screen.getByRole("button", { name: "Save" }));

    // Assert
    await waitFor(() => expect(calls(fetchMock, "PUT", "/me/concerns")).toHaveLength(1));
    expect(body(calls(fetchMock, "PUT", "/me/concerns")[0][1]).concerns).toEqual(PROPOSED);
    expect(await screen.findByText("Networking.")).toBeOnTheScreen();
  });

  test("the timer counts the seconds while recording", async () => {
    // Arrange
    jest.useFakeTimers();
    try {
      await openWithVoice();
      await fireEvent.press(await screen.findByRole("button", { name: "Talk it through" }));
      await screen.findByLabelText("Recording, 0:00");

      // Act
      await act(async () => jest.advanceTimersByTime(65_000));

      // Assert
      expect(screen.getByLabelText("Recording, 1:05")).toBeOnTheScreen();
    } finally {
      await backToRealTimers();
    }
  });

  test("a refused microphone says how to turn it on and records nothing", async () => {
    // Arrange
    jest.spyOn(Audio, "requestRecordingPermissionsAsync").mockResolvedValue({ granted: false, status: "denied", canAskAgain: false });
    const record = jest.spyOn(Audio.useAudioRecorder(), "record");
    await openWithVoice();

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Talk it through" }));

    // Assert
    expect(await screen.findByText(/microphone is turned off for Streetcar/)).toBeOnTheScreen();
    expect(record).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Talk it through" })).toBeOnTheScreen();
  });

  test.each([
    [422, /did not hear anything/],
    [413, /too long/],
    [503, /not available right now/],
  ])("a %i answer from the summary is explained and the mic comes back", async (status, message) => {
    // Arrange
    await openWithVoice({ "POST /me/voice/concerns": json({ message: "server words" }, status) });

    // Act
    await fireEvent.press(await screen.findByRole("button", { name: "Talk it through" }));
    await fireEvent.press(await screen.findByRole("button", { name: "Stop recording" }));

    // Assert
    expect(await screen.findByText(message)).toBeOnTheScreen();
    expect(await screen.findByRole("button", { name: "Talk it through" })).toBeOnTheScreen();
  });
});

describe("recording settings and messages", () => {
  test("iOS records 16 kHz mono 16-bit linear PCM as WAV", () => {
    // Arrange, Act
    const options = recordingOptions("ios");

    // Assert
    expect(options).toMatchObject({ extension: ".wav", sampleRate: 16000, numberOfChannels: 1 });
    expect(options.ios).toMatchObject({ outputFormat: "lpcm", linearPCMBitDepth: 16, linearPCMIsFloat: false });
  });

  test("Android keeps the AAC default", () => {
    // Arrange, Act
    const options = recordingOptions("android");

    // Assert
    expect(options.extension).toBe(".m4a");
    expect(options.numberOfChannels).toBe(1);
  });

  test.each([400, 413, 422, 502, 503])("no message for %i has a dash or an exclamation point", (status) => {
    // Arrange, Act
    const text = voiceErrorMessage({ status });

    // Assert
    expect(text).not.toMatch(/[!–—]/);
  });
});
