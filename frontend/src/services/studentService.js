import { HttpError, NetworkError, request } from "./httpClient";

const UNREACHABLE = "Unable to reach the server. Check that the API is running and try again.";

// Turns the client's errors into messages a user can read, as advisorService does.
// `fallbackMessage` may also be a function of the status, for errors that need telling apart.
async function call(path, options, fallbackMessage) {
  try {
    return await request(path, options);
  } catch (error) {
    if (error instanceof NetworkError) {
      throw new Error(UNREACHABLE);
    }
    if (error instanceof HttpError) {
      const fallback = typeof fallbackMessage === "function" ? fallbackMessage(error.status) : fallbackMessage;
      throw Object.assign(new Error(error.body.message || fallback), { status: error.status });
    }
    throw error;
  }
}

/** The sidebar counts: alumni conversations, upcoming appointments and tracked applications. */
export const fetchSummary = () =>
  call("/me/summary", undefined, "Unable to load your summary. Please try again.");

/** The signed-in student's appointments, oldest first. */
export const fetchMyAppointments = () =>
  call("/me/appointments", undefined, "Unable to load your appointments. Please try again.");

/** Every alumni account, with where this student stands with each. */
export const fetchMyAlumni = () =>
  call("/me/alumni", undefined, "Unable to load alumni. Please try again.");

/** Opens a conversation with one alum. Resolves to that alum's updated row. */
export const startConversation = (alumId, message) =>
  call(`/me/alumni/${alumId}/conversations`, { method: "POST", body: { message } },
    "Unable to send that message. Please try again.");

/** The student's tracked job applications, most recently applied first. */
export const fetchApplications = () =>
  call("/me/applications", undefined, "Unable to load your applications. Please try again.");

export const createApplication = (application) =>
  call("/me/applications", { method: "POST", body: application },
    "Unable to save that application. Please try again.");

export const updateApplication = (id, application) =>
  call(`/me/applications/${id}`, { method: "PUT", body: application },
    "Unable to save that application. Please try again.");

export const deleteApplication = (id) =>
  call(`/me/applications/${id}`, { method: "DELETE" },
    "Unable to delete that application. Please try again.");

/** The student's resume. A student with none gets blank fields and a null updatedAt. */
export const fetchResume = () =>
  call("/me/resume", undefined, "Unable to load your resume. Please try again.");

export const saveResume = (resume) =>
  call("/me/resume", { method: "PUT", body: resume }, "Unable to save your resume. Please try again.");

/** The student's onboarding answers ({ major, expectedGraduation, careerGoal, focus }), or null before they have any. */
export const fetchOnboarding = () =>
  call("/me/onboarding", undefined, "Unable to load your onboarding answers. Please try again.");

export const saveOnboarding = (answers) =>
  call("/me/onboarding", { method: "PUT", body: answers },
    "Unable to save your onboarding answers. Please try again.");

/** The courses and sections the student has hearted onto their schedule, as the phone's useSchedule reads them. */
export const fetchSchedule = () =>
  call("/me/schedule", undefined, "Unable to load your schedule. Please try again.");

/** Hearts one course or section. Resolves to the saved entry. */
export const addToSchedule = (entry) =>
  call("/me/schedule", { method: "POST", body: entry }, "Could not save that. Please try again.");

/** Removes one entry by its key: the section's crn, or the course code when it has none. */
export const removeFromSchedule = (entryKey) =>
  call(`/me/schedule/${encodeURIComponent(entryKey)}`, { method: "DELETE" },
    "Could not save that. Please try again.");

/** The courses the student confirmed from their degree audit. */
export const fetchCompletedCourses = () =>
  call("/me/completed-courses", undefined, "Unable to load your past courses. Please try again.");

/** Plain messages for a transcript the server refused without saying why, by status, as the phone's RecordPhase. */
export const TRANSCRIPT_ERRORS = {
  400: "That file is not a PDF. Download your unofficial transcript as a PDF and try again.",
  413: "That file is too large. The limit is 10 MB.",
  422: "That file does not look like a Tulane unofficial transcript.",
  502: "We could not read that transcript. Please try again in a moment.",
  503: "Reading transcripts is not set up on this server.",
};

/**
 * Sends an unofficial transcript PDF to be read, with the student's consent (POST /me/transcript).
 * Resolves to {courses, terms}: the courses read, for the student to check, and each term's notes
 * and printed totals. Nothing is saved by this call, and the PDF is not stored.
 */
export function readTranscript(file) {
  const form = new FormData();
  form.append("file", file, file.name || "unofficial-transcript.pdf");
  form.append("consent", "true");
  return call("/me/transcript", { method: "POST", form },
    (status) => TRANSCRIPT_ERRORS[status] ?? "Something went wrong. Please try again.");
}

/** Replaces the student's past courses with `courses` (PUT /me/completed-courses). Resolves to the list the server kept. */
export const saveCompletedCourses = (courses) =>
  call("/me/completed-courses", { method: "PUT", body: courses },
    "Unable to save your courses. Please try again.");

/** The role and company the student is aiming for, or null until they choose. */
export const fetchGoal = () =>
  call("/me/goal", undefined, "Unable to load your goal. Please try again.");

export const saveGoal = (goal) =>
  call("/me/goal", { method: "PUT", body: goal }, "Could not save your goal. Please try again.");

/** Ticks or unticks one "this week" action by its key (PUT /me/weekly-actions/{key}). Resolves to the updated list. */
export const setWeeklyAction = (key, done) =>
  call(`/me/weekly-actions/${encodeURIComponent(key)}`, { method: "PUT", body: { done } },
    "Could not save that. Please try again.");

/** Adds an action of the student's own ({ title, detail, due }). Resolves to the updated list. */
export const addWeeklyAction = (action) =>
  call("/me/weekly-actions", { method: "POST", body: action }, "Could not add that action. Please try again.");

/** Removes one of the student's own actions. Resolves to the updated list. */
export const removeWeeklyAction = (key) =>
  call(`/me/weekly-actions/${encodeURIComponent(key)}`, { method: "DELETE" },
    "Could not remove that action. Please try again.");

/** Plain messages for a resume the server refused without saying why, by status. */
export const RESUME_ERRORS = {
  400: "That file is not a PDF. Save your resume as a PDF and try again.",
  413: "That file is too large. The limit is 10 MB.",
  422: "That file does not look like a resume.",
  502: "We could not read that resume. Please try again in a moment.",
  503: "Reading resumes is not set up on this server.",
};

/** The resume read from the student's PDF ({header, sections, fileName, updatedAt}), or null before they upload one. */
export const fetchStructuredResume = () =>
  call("/me/resume/structured", undefined, "Unable to load your resume. Please try again.");

/**
 * Sends a resume PDF to be read, with the student's consent (POST /me/resume/pdf). Resolves to the
 * reading, which the server has saved as the student's resume. The PDF itself is not stored.
 */
export function uploadResumePdf(file) {
  const form = new FormData();
  form.append("file", file, file.name || "resume.pdf");
  form.append("consent", "true");
  return call("/me/resume/pdf", { method: "POST", form },
    (status) => RESUME_ERRORS[status] ?? "Something went wrong. Please try again.");
}

/** Removes the student's saved resume (the one read from a PDF). */
export const removeStructuredResume = () =>
  call("/me/resume/structured", { method: "DELETE" }, "Unable to remove your resume. Please try again.");

/** A student's resume read from a PDF, for the student, an advisor or any alum (no conversation needed); null when none. */
export const fetchStudentResume = (studentId) =>
  call(`/resumes/${studentId}`, undefined, (status) =>
    status === 403 ? "You do not have permission to view that resume." : "Unable to load that resume. Please try again.");

/** The signed-in student's saved concerns, in their order; empty when none. */
export const fetchConcerns = () =>
  call("/me/concerns", undefined, "Unable to load your concerns. Please try again.");

/** Replaces the student's concerns with these (zero to six {title, detail}). Resolves to them as saved. */
export const saveConcerns = (concerns) =>
  call("/me/concerns", { method: "PUT", body: { concerns } }, "Unable to save your concerns. Please try again.");

/** Whether this server can turn a recording into concerns: { available }. */
export const fetchVoiceAvailability = () =>
  call("/me/voice", undefined, "Unable to check for voice. Please try again.");

/** What each failed recording upload means to the student, by status. */
export const VOICE_ERRORS = {
  400: "We could not read that recording. Please record it again.",
  413: "That recording is too long. Keep it under five minutes.",
  415: "This server cannot take that kind of recording. Please type your concerns instead.",
  422: "We did not catch any concerns in that recording. Try again, or type them out.",
  502: "We could not listen to that recording just now. Please try again in a moment.",
  503: "Talking it through is not set up on this server.",
};

/**
 * Sends a recording (a 16 kHz mono WAV Blob) to be transcribed and summed up (POST /me/voice/concerns).
 * Resolves to { transcript, concerns }, which are not saved: the student edits them, then saves.
 */
export function proposeConcernsFromVoice(recording) {
  const form = new FormData();
  form.append("file", recording, "concerns.wav");
  return call("/me/voice/concerns", { method: "POST", form },
    (status) => VOICE_ERRORS[status] ?? "Something went wrong. Please try again.");
}
