import {
  courseCode,
  courseLine,
  formatDate,
  formatGpa,
  gradePoints,
  hoursLabel,
  noteLines,
  totals,
  transcriptByTerm,
} from "../lib/transcript";

/* Invented records only: no real student's transcript. */
const row = (term, code, credits, grade, extra = {}) => ({ term, code, title: `${code} title`, credits, grade, ...extra });

describe("a course on the transcript", () => {
  test("grades take the registrar's two-decimal points, and S, P, W, IP and a blank count for none", () => {
    // Arrange
    const grades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F", "a−", "A+"];

    // Act
    const points = grades.map(gradePoints);
    const uncounted = ["S", "P", "W", "IP", "", null, undefined].map(gradePoints);

    // Assert
    expect(points).toEqual([4, 3.67, 3.33, 3, 2.67, 2.33, 2, 1.67, 1.33, 1, 0.67, 0, 3.67, 4]);
    expect(uncounted).toEqual([null, null, null, null, null, null, null]);
  });

  test("a graded course earns its hours and carries quality points of grade points times hours, to two decimals", () => {
    // Arrange
    const aMinus = row("2023 Fall", "CMPS-1500", 3, "A-");
    const bPlus = row("2023 Fall", "MATH 1210", 4, "B+");

    // Act
    const a = courseLine(aMinus);
    const b = courseLine(bPlus);

    // Assert
    expect(a).toMatchObject({ code: "CMPS 1500", hours: 3, earned: 3, qualityHours: 3, qualityPoints: 11.01, attemptedOnly: false });
    expect(b.qualityPoints).toBe(13.32);
    expect(hoursLabel(a)).toBe("3.00");
  });

  test("an F counts its hours as quality hours but earns none", () => {
    // Arrange
    const failed = row("2023 Fall", "CHEM 1070", 3, "F");

    // Act
    const line = courseLine(failed);

    // Assert
    expect(line).toMatchObject({ earned: 0, qualityHours: 3, qualityPoints: 0, attemptedOnly: false });
  });

  test("an S earns its hours with no quality hours, and an S with no hours is shown in parentheses", () => {
    // Arrange
    const seminar = row("2023 Fall", "TIDE 1010", 1, "S");
    const lab = row("2023 Fall", "CHEM 1075", 0, "S");

    // Act
    const s = courseLine(seminar);
    const zero = courseLine(lab);

    // Assert
    expect(s).toMatchObject({ grade: "S", earned: 1, qualityHours: 0, qualityPoints: 0, attemptedOnly: false });
    expect(hoursLabel(s)).toBe("1.00");
    expect(zero.attemptedOnly).toBe(true);
    expect(hoursLabel(zero)).toBe("(0.00)");
  });

  test("a W is attempted only: no hours earned, none counted for quality, shown in parentheses", () => {
    // Arrange
    const withdrawn = row("2024 Spring", "PHYS 1310", 3, "W");

    // Act
    const line = courseLine(withdrawn);

    // Assert
    expect(line).toMatchObject({ grade: "W", earned: 0, qualityHours: 0, qualityPoints: 0, attemptedOnly: true });
    expect(hoursLabel(line)).toBe("(3.00)");
  });

  test("a course in progress has a blank grade, no quality points, and its hours in parentheses", () => {
    // Arrange
    const blank = row("2024 Fall", "CMPS 2200", 4, "");
    const ip = row("2024 Fall", "CMPS 2300", 3, "IP");

    // Act
    const lines = [blank, ip].map(courseLine);

    // Assert
    expect(lines.map((l) => l.grade)).toEqual(["", ""]);
    expect(lines.map((l) => l.qualityPoints)).toEqual([null, null]);
    expect(lines.map(hoursLabel)).toEqual(["(4.00)", "(3.00)"]);
  });

  test("the registrar's printed quality points and earned hours win over the computed ones", () => {
    // Arrange
    const printed = row("2023 Fall", "ECON 1010", 3, "A-", { qualityPoints: 11, earnedCredits: 2 });

    // Act
    const line = courseLine(printed);

    // Assert
    expect(line.qualityPoints).toBe(11);
    expect(line.earned).toBe(2);
  });

  test("a code keeps the app's spacing whether it comes with a hyphen or a space", () => {
    // Arrange
    const codes = ["CMPS-1500", "CMPS 1500", "ACCN - 2010"];

    // Act
    const shown = codes.map(courseCode);

    // Assert
    expect(shown).toEqual(["CMPS 1500", "CMPS 1500", "ACCN 2010"]);
  });
});

describe("the transcript by term", () => {
  test("terms come oldest first, in the registrar's 2023 Fall spelling and the app's Fall '23 one", () => {
    // Arrange
    const transcript = [
      row("2024 Summer", "MATH 2210", 3, "A"),
      row("2023 Fall", "ACCN 2010", 3, "A"),
      row("Spring '24", "FINE 3010", 3, "A"),
      row("Transfer", "ENGL 1010", 3, "S"),
    ];

    // Act
    const { terms } = transcriptByTerm(transcript);

    // Assert
    expect(terms.map((t) => t.term)).toEqual(["2023 Fall", "Spring '24", "2024 Summer", "Transfer"]);
  });

  test("each finished term has This term and Cumulative rows of earned hours, quality hours, quality points and GPA", () => {
    // Arrange: an A in 3 and a B+ in 4; then an A- in 3, a C in 3 and an S in 1
    const transcript = [
      row("2023 Fall", "ACCN 2010", 3, "A"),
      row("2023 Fall", "MATH 1210", 4, "B+"),
      row("2024 Spring", "FINE 3010", 3, "A-"),
      row("2024 Spring", "HIST 1010", 3, "C"),
      row("2024 Spring", "TIDE 1010", 1, "S"),
    ];

    // Act
    const { terms, cumulative } = transcriptByTerm(transcript);

    // Assert: 25.32 / 7 = 3.617; 17.01 / 6 = 2.835; 42.33 / 13 = 3.256
    expect(terms[0].thisTerm).toEqual({ ehrs: 7, qhrs: 7, qpts: 25.32, gpa: 3.617 });
    expect(terms[0].cumulative).toEqual({ ehrs: 7, qhrs: 7, qpts: 25.32, gpa: 3.617 });
    expect(terms[1].thisTerm).toEqual({ ehrs: 7, qhrs: 6, qpts: 17.01, gpa: 2.835 });
    expect(terms[1].cumulative).toEqual({ ehrs: 14, qhrs: 13, qpts: 42.33, gpa: 3.256 });
    expect(cumulative).toEqual(terms[1].cumulative);
    expect(formatGpa(cumulative.gpa, 3)).toBe("3.256");
  });

  test("a withdrawn term earns nothing, has no GPA, leaves the cumulative as it was, and says when", () => {
    // Arrange
    const transcript = [
      row("2023 Fall", "ACCN 2010", 3, "A"),
      row("2024 Spring", "FINE 3010", 3, "W"),
      row("2024 Spring", "PHYS 1310", 4, "W"),
    ];
    const notes = [{ term: "2024 Spring", withdrawnOn: "2024-03-15" }];

    // Act
    const { terms } = transcriptByTerm(transcript, notes);
    const spring = terms[1];

    // Assert
    expect(spring.thisTerm).toEqual({ ehrs: 0, qhrs: 0, qpts: 0, gpa: null });
    expect(spring.cumulative).toEqual(terms[0].cumulative);
    expect(spring.courses.map(hoursLabel)).toEqual(["(3.00)", "(4.00)"]);
    expect(noteLines(spring.notes)).toEqual(["Withdrew from the term on March 15, 2024"]);
  });

  test("transfer credit counts toward the cumulative earned hours but not the quality hours", () => {
    // Arrange: 6 transfer hours from two places, applied to the first term
    const transcript = [row("2023 Fall", "ACCN 2010", 3, "A")];
    const notes = [
      {
        term: "2023 Fall",
        transferCredits: [
          { institution: "Lakeshore Community College", hours: 4 },
          { institution: "Advanced Placement", hours: 2 },
        ],
      },
    ];

    // Act
    const { terms } = transcriptByTerm(transcript, notes);
    const fall = terms[0];

    // Assert
    expect(fall.thisTerm).toEqual({ ehrs: 3, qhrs: 3, qpts: 12, gpa: 4 });
    expect(fall.cumulative).toEqual({ ehrs: 9, qhrs: 3, qpts: 12, gpa: 4 });
    expect(noteLines(fall.notes)).toEqual([
      "Transfer credit: Lakeshore Community College, 4.00 hours",
      "Transfer credit: Advanced Placement, 2.00 hours",
      "Transfer total: 6.00 hours",
    ]);
  });

  test("a Dean's List term carries the flag, and a program note reads as its one printed line", () => {
    // Arrange: the empty strings a reading leaves for no note read as none
    const transcript = [row("2023 Fall", "ACCN 2010", 3, "A"), row("2024 Spring", "FINE 3010", 3, "A")];
    const notes = [
      { term: "2023 Fall", program: "Admitted program: School of Science and Engineering, Bachelor of Science", withdrawnOn: "" },
      { term: "2024 Spring", deansList: true, program: " Revised program: Freeman School of Business, Bachelor of Science in Management " },
      { term: "2024 Summer", program: "", withdrawnOn: "  " },
    ];

    // Act
    const { terms } = transcriptByTerm(transcript, notes);

    // Assert
    expect(terms.map((t) => t.notes.deansList)).toEqual([false, true, false]);
    expect(noteLines(terms[0].notes)).toEqual(["Admitted program: School of Science and Engineering, Bachelor of Science"]);
    expect(noteLines(terms[1].notes)).toEqual(["Revised program: Freeman School of Business, Bachelor of Science in Management"]);
    expect(noteLines(terms[2].notes)).toEqual([]);
  });

  test("an in-progress last term has no This term row and carries the cumulative forward unchanged", () => {
    // Arrange
    const transcript = [
      row("2023 Fall", "ACCN 2010", 3, "A"),
      row("2023 Fall", "MATH 1210", 4, "A-"),
      row("2024 Spring", "FINE 3010", 3, ""),
      row("2024 Spring", "CMPS 2200", 4, ""),
    ];

    // Act
    const { terms, cumulative } = transcriptByTerm(transcript);
    const spring = terms[1];

    // Assert: 12 + 14.68 = 26.68 over 7 = 3.811
    expect(spring.inProgress).toBe(true);
    expect(spring.thisTerm).toBeNull();
    expect(spring.cumulative).toEqual({ ehrs: 7, qhrs: 7, qpts: 26.68, gpa: 3.811 });
    expect(cumulative).toEqual(terms[0].cumulative);
  });

  test("a term with only transfer credit appears, with a Cumulative row and no This term row", () => {
    // Arrange
    const transcript = [row("2024 Spring", "FINE 3010", 3, "A")];
    const notes = [{ term: "2023 Summer", transferCredits: [{ institution: "Advanced Placement", hours: 3 }] }];

    // Act
    const { terms } = transcriptByTerm(transcript, notes);

    // Assert
    expect(terms.map((t) => t.term)).toEqual(["2023 Summer", "2024 Spring"]);
    expect(terms[0].thisTerm).toBeNull();
    expect(terms[0].cumulative).toEqual({ ehrs: 3, qhrs: 0, qpts: 0, gpa: null });
    expect(terms[1].cumulative).toEqual({ ehrs: 6, qhrs: 3, qpts: 12, gpa: 4 });
  });

  test("printed CURRENT and CUMULATIVE rows win, and the next term's cumulative builds on them", () => {
    // Arrange: the rows in the server's TermTotals shape
    const transcript = [row("2023 Fall", "ACCN 2010", 3, "A"), row("2024 Spring", "FINE 3010", 3, "A")];
    const printed = { printed: true, earnedHours: 3, qualityHours: 3, qualityPoints: 11.5, gpa: 3.833 };
    const notes = [{ term: "2023 Fall", current: printed, cumulative: printed }];

    // Act
    const { terms } = transcriptByTerm(transcript, notes);

    // Assert
    expect(terms[0].thisTerm).toEqual({ ehrs: 3, qhrs: 3, qpts: 11.5, gpa: 3.833 });
    expect(terms[0].cumulative).toEqual({ ehrs: 3, qhrs: 3, qpts: 11.5, gpa: 3.833 });
    expect(terms[1].cumulative).toEqual({ ehrs: 6, qhrs: 6, qpts: 23.5, gpa: 3.917 });
  });

  test("a row the transcript does not print (printed false, or null) leaves the computed figures", () => {
    // Arrange
    const transcript = [row("2023 Fall", "ACCN 2010", 3, "A")];
    const none = { printed: false, earnedHours: 0, qualityHours: 0, qualityPoints: 0, gpa: 0 };
    const notes = [{ term: "2023 Fall", current: none, cumulative: null }];

    // Act
    const { terms } = transcriptByTerm(transcript, notes);

    // Assert
    expect(terms[0].thisTerm).toEqual({ ehrs: 3, qhrs: 3, qpts: 12, gpa: 4 });
    expect(terms[0].cumulative).toEqual({ ehrs: 3, qhrs: 3, qpts: 12, gpa: 4 });
  });

  test("an all-A transcript is a 4.000", () => {
    // Arrange
    const transcript = [row("Fall '23", "ACCN 2010", 3, "A"), row("Spring '24", "CMPS 2200", 4, "A")];

    // Act
    const { cumulative } = transcriptByTerm(transcript);

    // Assert
    expect(formatGpa(cumulative.gpa, 3)).toBe("4.000");
    expect(formatGpa(null)).toBeNull();
  });

  test("totals of no courses are zero with no GPA, and a date that is not ISO reads as it is", () => {
    // Arrange
    const none = [];

    // Act
    const result = totals(none);

    // Assert
    expect(result).toEqual({ ehrs: 0, qhrs: 0, qpts: 0, gpa: null });
    expect(formatDate("15 Mar 2024")).toBe("15 Mar 2024");
  });
});
