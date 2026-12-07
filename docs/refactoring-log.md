# Refactoring Log

Before/after entries for each refactoring, with the commit that made it.

## 1. Split `DemoDataService` into fixtures and session state

**Principle:** Single Responsibility · **Jira:** SCRUM-59 (SCRUM-61 to SCRUM-64) · **Commit:** [`fec28c0`](https://github.com/WeildTheSword/streetcar/commit/fec28c0)

**Before.** `DemoDataService` held the hardcoded demo fixtures *and* the demo's mutable state (the onboarding flags and the identities that sign-ups wear). Every fixture method read the state maps, so the class had two reasons to change, and all four of its callers depended on both jobs. See [solid-audit.md](solid-audit.md) for why this one was picked.

```mermaid
classDiagram
    class DemoDataService {
        -onboarded: Map~String, Boolean~
        -identities: Map~String, String[]~
        +users() List~DemoUser~
        +morgan() Student
        +bill() Advisor
        +schedule() List~Appointment~
        +updates() List~FeedItem~
        +alumniRadar() List~AlumniRadarRow~
        +isOnboarded(studentId) boolean
        +completeOnboarding(studentId) void
        +setIdentity(profileId, name, initials) void
        +resetOnboarding() void
    }
    StudentService --> DemoDataService
    AdvisorService --> DemoDataService
    AuthService --> DemoDataService
    AuthController --> DemoDataService
```

**After.** `DemoFixtures` is stateless: each method is a pure function of the identity and onboarding flag passed in. `DemoSessionState` owns the two maps. The services read the state, then ask the fixtures for the matching record. `AuthController` only needs the state to reset the demo, so it no longer sees the fixtures at all. The `String[]` identity pair became an `Identity` record.

```mermaid
classDiagram
    class DemoFixtures {
        +MORGAN_ID: String
        +BILL_ID: String
        +MORGAN: Identity
        +BILL: Identity
        +users() List~DemoUser~
        +morgan(who, onboarded) Student
        +bill(who) Advisor
        +schedule(morgan) List~Appointment~
        +updates() List~FeedItem~
        +alumniRadar() List~AlumniRadarRow~
    }
    class DemoSessionState {
        -onboarded: Map~String, Boolean~
        -identities: Map~String, Identity~
        +isOnboarded(studentId) boolean
        +completeOnboarding(studentId) void
        +setIdentity(profileId, identity) void
        +identityOr(profileId, fallback) Identity
        +reset() void
    }
    class Identity {
        <<record>>
        +name: String
        +initials: String
    }
    StudentService --> DemoFixtures
    StudentService --> DemoSessionState
    AdvisorService --> DemoFixtures
    AdvisorService --> DemoSessionState
    AuthService --> DemoFixtures
    AuthService --> DemoSessionState
    AuthController --> DemoSessionState
    DemoSessionState ..> Identity
    DemoFixtures ..> Identity
```

**Result.** The API responses are unchanged. The fixtures and the state are now tested separately (`DemoFixturesTest`, `DemoSessionStateTest`), and a state test no longer builds the fixture set.

## 2. Move submission validation out of `SubmissionController`

**Principle:** Single Responsibility · **Jira:** SCRUM-68 · **Commit:** [`7bfd8d8`](https://github.com/WeildTheSword/streetcar/commit/7bfd8d8)

**Before.** `SubmissionController` mapped the `/submissions` routes and also decided what a valid submission is. The GPA range, its two-decimal limit and the 2000 / 120 / 200 character limits were private methods on the controller, and the error message repeated the same numbers by hand. The rules had no test of their own: the only way to exercise them was through an HTTP request.

```java
// SubmissionController
private void validate(Submission input) {
    if (input.gpa() == null || input.gpa().compareTo(BigDecimal.ZERO) < 0
            || input.gpa().compareTo(new BigDecimal("4")) > 0
            || input.gpa().stripTrailingZeros().scale() > 2
            || !validText(input.completedCourses(), 2000)
            || !validText(input.major(), 120) || !validText(input.careerGoal(), 200)) {
        throw new IllegalArgumentException();
    }
}
```

**After.** `SubmissionValidator` owns the rules, the limits as named constants, and the message built from those constants. The controller is injected with it and only maps requests and errors.

```java
// SubmissionController
public Submission create(@RequestBody Submission input) {
    validator.validate(input);
    return service.create(input);
}
```

**Result.** `POST` and `PUT /submissions` answer exactly as before, including the 400 message. The rules now have their own unit tests (`SubmissionValidatorTest`, eight cases including the GPA boundaries and trimmed lengths), and a limit lives in one place instead of two.

## 3. Move the demo reset out of `AuthController`

**Principle:** Single Responsibility · **Jira:** SCRUM-69 · **Commit:** [`3c542ed`](https://github.com/WeildTheSword/streetcar/commit/3c542ed)

**Before.** `POST /auth/reset` reset the demo inside the controller. `AuthController` depended on `DemoSessionState` only for this, so an HTTP class had to know every place demo state lives. Any new piece of demo state would have meant editing the controller.

```java
// AuthController
public ResponseEntity<Void> reset() {
    session.reset();
    authService.clearCreatedAccounts();
    return ResponseEntity.noContent().build();
}
```

**After.** `DemoResetService` owns "put the demo back to its opening state". The controller depends on `AuthService` and `DemoResetService` only, and `reset()` makes one call.

```java
// AuthController
public ResponseEntity<Void> reset() {
    demoReset.reset();
    return ResponseEntity.noContent().build();
}
```

**Result.** `/auth/reset` behaves as before: it was checked against the running API by signing up, onboarding, resetting, and confirming the created account is refused and onboarding is cleared. `DemoResetServiceTest` covers the reset directly with four cases, and `AuthController` no longer imports `DemoSessionState`.

> Later removed (SCRUM-157): `POST /auth/reset` and `DemoResetService` were deleted along with the Restart demo button, because the app is live and no longer a demo.

## 4. Extract the shared submission form fields out of `SubmissionsPage`

**Principle:** Single Responsibility · **Jira:** SCRUM-70 · **Commit:** [`215e9b1`](https://github.com/WeildTheSword/streetcar/commit/215e9b1)

**Before.** `SubmissionsPage.jsx` rendered the four submission fields twice, once in the create form and once in the inline edit form. The labels, the 2000 / 120 / 200 `maxLength` limits, the "fill in every field" check and its message were all written out in both places. Changing one field meant editing two copies and keeping them in step by hand.

```jsx
// create form                                   // edit form
<label htmlFor="major">Major</label>             <label htmlFor={`major-${record.id}`}>Major</label>
<input id="major" name="major"                   <input id={`major-${record.id}`} name="major"
  maxLength={120} required />                      maxLength={120} defaultValue={record.major} required />
```

**After.** `components/SubmissionFields.jsx` renders the four fields once and takes an id suffix and default values. The blank-field check, its message, and reading a form into the API shape live in `lib/submissionForm.js`. The page uses both in each form.

```jsx
<SubmissionFields />                                            // create
<SubmissionFields idSuffix={record.id} values={record} />       // edit
```

**Result.** The rendered page is the same, and both existing `SubmissionsPage` test files pass unchanged. `SubmissionFields.test.jsx` adds a render test and an interaction test for the new component. The page drops from 147 to 135 lines, and the field markup now exists in one place.

## 5. Split `StudentDashboard` into section components

**Principle:** Single Responsibility · **Smell:** Large Class (God component), Long Method · **Move:** Extract Component (Extract Class) · **Jira:** SCRUM-79 · **Commit:** [`64392d8`](https://github.com/WeildTheSword/streetcar/commit/64392d8)

**Before.** `StudentDashboard.jsx` was one 503-line function. It fetched the student, handled the loading and error states, and rendered every section of the page inline: the header, the match hero, four path cards, the course table, the alumni threads and the weekly checklist. Three private helpers (`SectionCard`, `CardCta`, `Panel`) and the conversation status map sat at the top of the same file. Changing one section meant reading past all the others, and the page had no tests.

```jsx
export function StudentDashboard() {
  // ...fetch, error, loading...
  return (
    <AppShell ...>
      <div className="mb-6 flex ...">            {/* page head, 18 lines */}
      <div data-tour="hero" ...>                 {/* hero, 37 lines */}
      <SectionCard eyebrow="My top firms">       {/* four cards, 90 lines */}
      <Panel data-tour="courses" ...><table>     {/* course table, 57 lines */}
      ...
```

**After.** Each section is its own component under `components/student/`, with its data passed in as props: `PathHeader`, `MatchHero`, `AdvisingMeetingCard`, `ConcernsCard`, `TopFirmsCard`, `StrategiesCard`, `CourseFitPanel`, `AlumniConversationsPanel` and `WeeklyActionsPanel`. The shared shells moved to `SectionCard.jsx` (with `CardCta`) and `Panel.jsx`. Helpers used by one section moved with it: `MindIcon` into `ConcernsCard`, the status map into `AlumniConversationsPanel`, the done count into `WeeklyActionsPanel`. The page now loads data, handles loading and error, and lays out the grid.

```jsx
<PathHeader firstName={student.name.split(" ")[0]} />
<MatchHero matchPercent={student.matchPercent} ... />
<div className="mt-3 grid grid-cols-4 gap-3">
  <AdvisingMeetingCard />
  <ConcernsCard concerns={student.concerns} />
  <TopFirmsCard firms={student.firms} />
  <StrategiesCard strategies={student.strategies} />
</div>
```

**Result.** The page drops from 503 to 126 lines, and the largest section file is 84 lines. `StudentDashboard.test.jsx` (one render test, one walkthrough interaction test) was committed first, against the unchanged page, and passes unchanged after the split; the full suite passes, 33 of 33. The rendered DOM for the fixture student was captured before and after and is byte-identical, so there is no visual change.

## 6. Extract one helper per list out of `DemoFixtures.morgan()`

**Smell:** [Long Method](https://refactoring.guru/smells/long-method) · **Move:** Extract Method · **Jira:** SCRUM-74 · **Commit:** [`9df6c17`](https://github.com/WeildTheSword/streetcar/commit/9df6c17)

**Before.** `morgan()` was 106 lines: one `new Student(...)` call that built eight unrelated lists inline, from career matches to weekly actions. Reading what a student is made of meant scrolling past every transcript row and alumni message, and the only way to tell where one list ended and the next began was to count parentheses.

```java
public Student morgan(Identity who, boolean onboarded) {
    return new Student(
        MORGAN_ID, who.name(), who.initials(), /* ...scalar fields... */ onboarded,
        List.of(
            new CareerMatch("Private Equity Analyst", 79),
            // ...3 more
        ),
        List.of(
            new Concern("The technical screen", /* ... */),
            // ...3 more
        ),
        // ...six more inline lists, 80 more lines
    );
}
```

**After.** Each list is a private method named for what it holds, and `morgan()` reads as a table of contents.

```java
public Student morgan(Identity who, boolean onboarded) {
    return new Student(
        MORGAN_ID, who.name(), who.initials(), /* ...scalar fields... */ onboarded,
        careerMatches(),
        concerns(),
        firms(),
        strategies(),
        transcript(),
        recommendedCourses(),
        alumniConversations(),
        weeklyActions()
    );
}

private static List<CareerMatch> careerMatches() {
    return List.of(
        new CareerMatch("Private Equity Analyst", 79),
        // ...
    );
}
```

**Result.** `morgan()` drops from 106 lines to 24 and fits on one screen. The list contents were moved, not retyped, and the JSON from `GET /students/morgan-thibodaux`, `/advisors/bill-hudlow/dashboard` and both `/auth/login` accounts is byte-identical before and after. `./mvnw verify` passes all 51 tests with the service coverage gate met.

## 7. Pass `Identity` instead of a separate name and initials

**Smell:** [Data Clumps](https://refactoring.guru/smells/data-clumps) · **Move:** Introduce Parameter Object · **Jira:** SCRUM-77 · **Commit:** [`4edd427`](https://github.com/WeildTheSword/streetcar/commit/4edd427)

**Before.** A person's name and initials always travelled together, but as two loose arguments. The `Identity` record already existed for the demo session state, yet `Student`, `Advisor`, `Appointment` and `DemoUser` all took the pair separately, so every call site unpacked it by hand, and sign-up packed it back up again.

```java
// DemoFixtures
new DemoUser("morgan@tulane.edu", "streetcar", "STUDENT", MORGAN_ID,
    MORGAN.name(), MORGAN.initials(), "Finance + CS · Junior")
new Advisor(BILL_ID, who.name(), who.initials(), "Freeman · Consultant", 28, 7)
new Appointment("appt-1", MORGAN_ID, morgan.name(), morgan.initials(), "11:30 AM", ...)

// AuthService.signUp
DemoUser user = new DemoUser(email, password, role, profileId, name, initialsOf(name), subtitle);
session.setIdentity(user.profileId(), new Identity(name, user.initials()));
```

**After.** Each of the four records has a second constructor that takes an `Identity` and delegates to the canonical one. Callers pass the `Identity` whole, and sign-up builds it once and hands the same object to both the account and the session.

```java
// DemoFixtures
new DemoUser("morgan@tulane.edu", "streetcar", "STUDENT", MORGAN_ID, MORGAN, "Finance + CS · Junior")
new Advisor(BILL_ID, who, "Freeman · Consultant", 28, 7)
new Appointment("appt-1", MORGAN_ID, morgan, "11:30 AM", ...)

// AuthService.signUp
Identity who = new Identity(name, initialsOf(name));
DemoUser user = new DemoUser(email, password, role, profileId, who, subtitle);
session.setIdentity(user.profileId(), who);
```

**Result.** No call in `DemoFixtures` or `AuthService` passes `x.name(), x.initials()` as a pair any more. The record components are unchanged, so the JSON stays flat, and the responses from `/students/morgan-thibodaux`, `/advisors/bill-hudlow/dashboard` and both `/auth/login` accounts are byte-identical before and after. `DemoFixturesTest` gains `usersAreShownUnderTheFixtureIdentities`, and `./mvnw verify` passes all 52 tests with the service coverage gate met.

## 8. Replace `LoginPage`'s copy conditionals with lookup tables

**Smell:** [Switch Statements](https://refactoring.guru/smells/switch-statements) (the same conditional repeated) · **Move:** Replace Conditional with a lookup table · **Jira:** SCRUM-75 · **Commit:** [`da766b0`](https://github.com/WeildTheSword/streetcar/commit/da766b0)

**Before.** `LoginPage.jsx` chose its copy by branching on the same two values again and again: `mode === "signup"` picked the eyebrow, heading, lede and switch link, and `role === "ADVISOR"` picked the role label, the "Not a student?" link, the wrong-account error and two transition messages. The strings for one mode or role were scattered across the file, and a third mode or role would have meant finding and editing every branch.

```jsx
<h2>{mode === "signup" ? "Create your account" : "Welcome back"}</h2>
<p>
  {mode === "signup"
    ? "Takes a moment. Streetcar builds the rest from your record."
    : "Use your Tulane credentials to continue."}
</p>
// ...and in the handlers
setError(
  role === "ADVISOR"
    ? "That is a student account. Choose Student, or use advisor credentials."
    : "That is an advisor account. Choose Advisor, or use student credentials.",
);
```

**After.** `MODE_COPY` and `ROLE_COPY` hold every mode- and role-specific string, keyed by mode and by role. The component looks its copy up once and reads from it.

```jsx
const MODE_COPY = {
  signup: { eyebrow: "sign up", heading: "Create your account", lede: "...", switchLabel: "...", switchTo: "signin" },
  signin: { eyebrow: "sign in", heading: "Welcome back", lede: "...", switchLabel: "...", switchTo: "signup" },
};

<h2>{modeCopy.heading}</h2>
<p>{modeCopy.lede}</p>
setError(ROLE_COPY[role].wrongAccount);
```

**Result.** No copy ternary on `mode` or `role` remains. The conditionals that are left choose behavior (which form to show, which route to open), not words. `LoginPage.test.jsx` was written and committed first, against the old code: a render test, a sign-up/sign-in toggle test, and two tests for the role copy (the wrong-account error and the transition message). All four pass unchanged after the refactor, and `npm run lint` and `npm run build` pass with no new warnings.

## 9. Split `AdvisorDashboard` into section components

**Smell:** [Large Class](https://refactoring.guru/smells/large-class) (God component), [Long Method](https://refactoring.guru/smells/long-method) · **Move:** Extract Component (Extract Class) · **Jira:** SCRUM-76 · **Commit:** [`c7f08b5`](https://github.com/WeildTheSword/streetcar/commit/c7f08b5)

**Before.** `AdvisorDashboard.jsx` was one 521-line component. It fetched the dashboard, handled the loading and error states, and then rendered every section of the advisor console inline: the heading, the pre-brief hero, four student cards, today's schedule, the updates feed and the alumni radar table. The lookup tables for chip colors and feed icons sat at the top of the file, far from the sections that used them, and none of it had a test.

```jsx
export function AdvisorDashboard() {
  // ...fetch, error and loading states...
  return (
    <AppShell sections={sections} /* ... */>
      {/* Hero pre-brief */}
      <div data-tour="prebrief" /* ...58 lines... */>
      {/* Four cards */}
      <div className="mt-3 grid grid-cols-4 gap-3">
        <Card title={`${firstName} is talking to`} /* ...120 lines for four cards... */>
      {/* Schedule + updates */}
      {/* Alumni radar */}
      <section data-tour="radar" /* ...67 lines... */>
    </AppShell>
  );
}
```

**After.** Each section is its own component under `components/advisor/`, takes its data as props, and keeps its own lookup table (`STATUS_CHIP` in `TalkingToCard`, `TONE_DOT` in `ConcernsCard`, `FEED_ICON` in `UpdatesFeed`). The page loads the data and lays the sections out.

```jsx
<AppShell sections={SECTIONS} /* ... */>
  <AppointmentHeading greetingName={/* ... */} />
  <PreBriefHero nextStudent={nextStudent} nextAppointment={nextAppointment} />
  <div className="mt-3 grid grid-cols-4 gap-3">
    <TalkingToCard firstName={firstName} conversations={nextStudent.conversations} />
    <ConcernsCard firstName={firstName} concerns={nextStudent.concerns} />
    <TopFirmCard /* ... */ />
    <StrategiesCard firstName={firstName} strategies={nextStudent.strategies} />
  </div>
  <div className="mt-7 grid grid-cols-[1fr_360px] gap-7">
    <TodaySchedule schedule={schedule} nextStudentId={nextStudent.id} />
    <UpdatesFeed updates={updates} />
  </div>
  <AlumniRadar alumniRadar={alumniRadar} />
  <DemoGuide key="advisor" steps={ADVISOR_STEPS} intro />
</AppShell>
```

**Result.** The page drops from 521 to 123 lines, and the largest section file is 81 lines. The JSX was moved by line range, not retyped. `AdvisorDashboard.test.jsx` (a render test that also checks the three walkthrough targets, a walkthrough interaction test, and a failed-load test) was committed first, against the unchanged page, and passes unchanged after the split. The rendered DOM for the fixture dashboard was captured before and after and is byte-identical, so the console looks the same. `npm run lint` and `npm run build` pass with no new warnings.

## 10. Extract the transcript reveal out of `OnboardingPage` into a hook

**Smell:** [Long Method](https://refactoring.guru/smells/long-method) · **Move:** Extract Method (custom hook) · **Jira:** SCRUM-80 · **Commit:** [`8518ac8`](https://github.com/WeildTheSword/streetcar/commit/8518ac8)

**Before.** `OnboardingPage` was one 542-line component holding ten `useState` hooks. The profile form's state (Splash ID, major, graduation term, goal, focus) sat next to the animated reveal: a row counter and a stage counter, two timer effects that advanced them, and four values derived from them. Reading the form meant reading past the animation, and the reveal could only be tested through the whole page.

```jsx
// OnboardingPage
const [rows, setRows] = useState(0);
const [stage, setStage] = useState(0);
useEffect(() => { /* stream one row every 130 ms while phase is "transcript" */ }, [phase, rows, transcript.length]);
useEffect(() => { /* advance one stage every 850 ms while phase is "scan" */ }, [phase, stage]);
const shown = transcript.slice(0, rows);
const transcriptDone = transcript.length > 0 && rows >= transcript.length;
```

**After.** `hooks/useTranscriptReveal.js` owns the counters, both effects, the timings and the derived values. The page keeps its form state, the student fetch and the phase, and asks the hook for what it renders.

```jsx
const { shown, credits, transcriptDone, stage, scanComplete } = useTranscriptReveal({
  transcript,
  streaming: phase === "transcript",
  scanning: phase === "scan",
  stageCount: STAGES.length,
});
```

**Result.** The page drops from 542 to 527 lines and from ten `useState` hooks to eight, with no reveal state or effects of its own. `OnboardingPage.test.jsx` was written first and passed on the unchanged page — one render test and four interaction tests that drive the profile, transcript and scan steps on fake timers — and passes unchanged after the move. `useTranscriptReveal.test.js` adds two `renderHook` cases for what the page cannot easily reach: an empty transcript is never reported as done, and streaming pauses with its progress kept when its flag turns off. The full suite is 38 tests, all passing.

## 11. Move the text trimming onto `Submission` and extract the not-found helper

**Smell:** [Duplicate Code](https://refactoring.guru/smells/duplicate-code), [Feature Envy](https://refactoring.guru/smells/feature-envy) · **Move:** Move Method, Extract Method · **Jira:** SCRUM-81 · **Commit:** [`4564f45`](https://github.com/WeildTheSword/streetcar/commit/4564f45)

**Before.** `create()` and `update()` both reached into the `Submission` to trim the same three text fields before binding them, and the not-found exception was built by hand in three places. A fourth text field, or a change to the message, meant editing every copy.

```java
// SubmissionService.create() and update()
.params(input.gpa(), input.completedCourses().strip(),
        input.major().strip(), input.careerGoal().strip())
// getById(), update() and delete()
throw new NoSuchElementException("Submission " + id + " not found");
```

**After.** `Submission.normalized()` returns a trimmed copy, so the rule lives on the record whose fields it touches. One private `notFound(id)` builds the exception.

```java
// SubmissionService
Submission clean = input.normalized();
jdbc.sql("INSERT ...").params(clean.gpa(), clean.completedCourses(), clean.major(), clean.careerGoal())
...
throw notFound(id);
```

**Result.** `SubmissionService` no longer calls `.strip()`, and the message is built once. The nine existing `SubmissionServiceTest` cases pass unchanged, including the trimming and the three not-found cases; `SubmissionTest` adds a unit test for `normalized()`. `./mvnw verify` passes with service line coverage at 100%.

## 12. Break up `AuthService.signUp()` into named steps

**Smell:** [Long Method](https://refactoring.guru/smells/long-method) · **Move:** Extract Method, Decompose Conditional, Replace Temp with Query · **Jira:** SCRUM-82 · **Commit:** [`8577c75`](https://github.com/WeildTheSword/streetcar/commit/8577c75)

**Before.** `signUp()` was 29 lines doing four jobs in one body: a five-line blank-field check, a temp variable for the taken-email check, building the `Identity` and `DemoUser` inline, and storing the account. refactoring.guru's rule is that any method over ten lines should make you start asking questions.

```java
public Optional<AuthResponse> signUp(SignupRequest request) {
    if (request == null
            || isBlank(request.name())
            || isBlank(request.email())
            || isBlank(request.password())
            || isBlank(request.role())) {
        return Optional.empty();
    }
    String email = request.email().trim().toLowerCase();
    boolean taken = allUsers().anyMatch(user -> user.email().equals(email));
    if (taken) {
        return Optional.empty();
    }
    AccountRole role = AccountRole.fromRequest(request.role());
    String name = request.name().trim();
    Identity who = new Identity(name, initialsOf(name));
    DemoUser user = new DemoUser(email, request.password(), role.name(),
        role.fixtureProfileId(), who, role.defaultSubtitle());
    created.put(email, user);
    session.setIdentity(user.profileId(), who);
    return Optional.of(toResponse(user));
}
```

**After.** Each job has a name: `isComplete()` (Decompose Conditional), `isTaken()` (Replace Temp with Query) and `newAccount()` (Extract Method). `signUp()` now reads as the steps it takes.

```java
public Optional<AuthResponse> signUp(SignupRequest request) {
    if (!isComplete(request)) {
        return Optional.empty();
    }
    String email = request.email().trim().toLowerCase();
    if (isTaken(email)) {
        return Optional.empty();
    }
    DemoUser user = newAccount(request, email);
    created.put(email, user);
    session.setIdentity(user.profileId(), new Identity(user.displayName(), user.initials()));
    return Optional.of(toResponse(user));
}
```

**Result.** `signUp()` goes from 29 lines to 13. The three `signUp` tests in `AuthServiceTest` (student sign-up, advisor sign-up, blank fields and taken email) passed before the change and pass unchanged after it, 8 of 8 in the class. `./mvnw verify` passes all 53 backend tests and the coverage gate.

## 13. Give `StudentService` and `AdvisorService` one shared way to build the current Morgan

**Smell:** [Duplicate Code](https://refactoring.guru/smells/duplicate-code), [Feature Envy](https://refactoring.guru/smells/feature-envy) · **Move:** Move Method · **Jira:** SCRUM-78 · **Commit:** [`1e4d0b0`](https://github.com/WeildTheSword/streetcar/commit/1e4d0b0)

**Before.** Both services rebuilt "Morgan as of right now" themselves: look up the identity a sign-up gave the profile, look up the onboarding flag, and pass both to the fixture. The logic was more interested in `DemoSessionState` than in either service, and any new piece of per-session state would have meant editing both copies in step.

```java
// StudentService.getStudent()
fixtures.morgan(session.identityOr(MORGAN_ID, MORGAN), session.isOnboarded(MORGAN_ID))
// AdvisorService.getDashboard()
Identity morgan = session.identityOr(MORGAN_ID, MORGAN);
fixtures.morgan(morgan, session.isOnboarded(MORGAN_ID))
```

**After.** `CurrentProfiles` is the one place where the session state is laid over the fixtures. Both services ask it for the profile they need, and `AdvisorService` no longer depends on `DemoSessionState` at all.

```java
// StudentService
return Optional.of(profiles.morgan());
// AdvisorService
List<Appointment> schedule = fixtures.schedule(profiles.morganIdentity());
new AdvisorDashboard(profiles.bill(), profiles.morgan(), schedule.get(0), ...)
```

**Result.** Neither service calls `identityOr` or `isOnboarded` itself. Two tests were added before the change and passed on the old code: one per service, covering a sign-up name and onboarding. They pass unchanged after it, and `CurrentProfilesTest` adds three cases. Against the running API, `/students/morgan-thibodaux` and `/advisors/bill-hudlow/dashboard` return byte-identical JSON before and after, both fresh and after onboarding plus a sign-up that renames Morgan. `./mvnw verify` passes.
