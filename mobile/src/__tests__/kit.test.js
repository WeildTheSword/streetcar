import { useState } from "react";
import { Text } from "react-native";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { ConfirmDialog, DateField, HeroHeader, Segmented, Sheet, StatTile, SunArt, TileGrid } from "../components/kit";
import { colors, type } from "../theme";

const hidden = { includeHiddenElements: true };

describe("theme additions", () => {
  test("the web's extra colors and the hero type are tokens", () => {
    // Arrange + Act
    const { rose, amber, violet, sky, highlight, live, ink } = colors;

    // Assert
    expect({ rose, amber, violet, sky, highlight, ink }).toEqual({
      rose: "#e11d48",
      amber: "#f59e0b",
      violet: "#7c3aed",
      sky: "#0ea5e9",
      highlight: "#fff8ea",
      ink: "#0f1011",
    });
    expect(live).toEqual({
      ink: "#1e3d2f",
      deep: "#2f5d4b",
      text: "#2f4d3e",
      line: "#cfe3d5",
      wash: "#e3f1e7",
      soft: "#f2f8ee",
      go: "#1f7a4d",
    });
    expect(type.hero).toEqual({
      fontSize: 52,
      lineHeight: 50,
      fontWeight: "900",
      letterSpacing: -2.3,
      textTransform: "uppercase",
      color: "#0f1011",
    });
    expect(type.heroSub).toEqual({
      fontSize: 20,
      lineHeight: 22,
      fontWeight: "900",
      letterSpacing: -0.6,
      textTransform: "uppercase",
      color: "#0f1011",
    });
    expect(type.eyebrow).toEqual({
      fontSize: 11,
      fontWeight: "600",
      letterSpacing: 1.4,
      textTransform: "uppercase",
      color: "#8a8a85",
    });
  });
});

describe("HeroHeader", () => {
  test("shows the title as a header, the subline, and sun art that screen readers skip", async () => {
    // Arrange + Act
    await render(<HeroHeader eyebrow="Plan" title="COURSES." subline="SPRING 2027" lede="Pick a term." art="sun" />);

    // Assert
    expect(screen.getByRole("header", { name: "COURSES." })).toBeOnTheScreen();
    expect(screen.getByText("SPRING 2027")).toBeOnTheScreen();
    expect(screen.getByText("Pick a term.")).toBeOnTheScreen();
    expect(screen.getByTestId("sun-art", hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId("sun-art")).toBeNull();
  });

  test("with art set to null draws no sun, and shows the node on the right", async () => {
    // Arrange + Act
    await render(<HeroHeader title="MESSAGES." art={null} right={<Text>New</Text>} />);

    // Assert
    expect(screen.queryByTestId("sun-art", hidden)).toBeNull();
    expect(screen.getByText("New")).toBeOnTheScreen();
  });

  test("a title too wide for a 390 pt phone shrinks to fit, one line per line it was given, instead of breaking a word", async () => {
    // Arrange + Act
    await render(<HeroHeader title={"AFTERNOON,\nCHRISTOPHER."} />);

    // Assert
    const title = screen.getByRole("header");
    expect(title.props.numberOfLines).toBe(2);
    expect(title.props.adjustsFontSizeToFit).toBe(true);
    expect(title.props.minimumFontScale).toBeLessThan(1);
  });

  test("a one-line title stays on one line", async () => {
    // Arrange + Act
    await render(<HeroHeader title="APPLICATIONS." />);

    // Assert
    expect(screen.getByRole("header").props.numberOfLines).toBe(1);
  });

  test("SunArt alone is hidden from accessibility", async () => {
    // Arrange + Act
    await render(<SunArt size={60} />);

    // Assert
    expect(screen.getByTestId("sun-art", hidden)).toBeOnTheScreen();
    expect(screen.queryByTestId("sun-art")).toBeNull();
  });
});

describe("Segmented", () => {
  const OPTIONS = [
    { key: "all", label: "All" },
    { key: "alumni", label: "Alumni", count: 4, dot: true },
    { key: "advisors", label: "Advisors" },
  ];

  test("three 44 pt buttons, the chosen one selected, the count and the dot shown", async () => {
    // Arrange + Act
    await render(<Segmented options={OPTIONS} value="all" onChange={() => {}} accessibilityLabel="Show" />);

    // Assert
    const buttons = screen.getAllByRole("button");
    expect(buttons).toHaveLength(3);
    for (const button of buttons) expect(button).toHaveStyle({ minHeight: 44 });
    expect(screen.getByRole("button", { name: "All" }).props.accessibilityState).toEqual({ selected: true });
    expect(screen.getByRole("button", { name: "Alumni, 4, unread" }).props.accessibilityState).toEqual({ selected: false });
    expect(screen.getByText("4")).toBeOnTheScreen();
    expect(screen.getByTestId("segmented-dot-alumni", hidden)).toBeOnTheScreen();
  });

  test("a label too wide for its segment shrinks to fit on one line instead of being cut off", async () => {
    // Arrange + Act
    await render(
      <Segmented
        options={[
          { key: "applied", label: "Applied" },
          { key: "interview", label: "Interview" },
          { key: "offer", label: "Offer" },
          { key: "rejected", label: "Rejected" },
        ]}
        value="applied"
        onChange={() => {}}
      />,
    );

    // Assert
    const label = screen.getByText("Interview");
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.adjustsFontSizeToFit).toBe(true);
    expect(label.props.minimumFontScale).toBeLessThan(1);
  });

  test("pressing another option calls onChange with its key", async () => {
    // Arrange
    const onChange = jest.fn();
    await render(<Segmented options={OPTIONS} value="all" onChange={onChange} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Advisors" }));

    // Assert
    expect(onChange).toHaveBeenCalledWith("advisors");
  });
});

describe("Sheet", () => {
  test("full height: its children, then the footer, and Close calls onClose", async () => {
    // Arrange
    const onClose = jest.fn();
    await render(
      <Sheet visible onClose={onClose} title="Pick a term" footer={<Text>Footer line</Text>}>
        <Text>Body line</Text>
      </Sheet>,
    );

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Close" }));

    // Assert
    expect(screen.getAllByText(/line$/).map((node) => node.props.children)).toEqual(["Body line", "Footer line"]);
    expect(screen.getByTestId("sheet").props.presentationStyle).toBe("pageSheet");
    expect(screen.getByRole("button", { name: "Close" })).toHaveStyle({ minHeight: 44, minWidth: 44 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("Android back and the swipe down (requestClose) call onClose", async () => {
    // Arrange
    const onClose = jest.fn();
    await render(
      <Sheet visible onClose={onClose} title="Pick a term">
        <Text>Body line</Text>
      </Sheet>,
    );

    // Act
    await fireEvent(screen.getByTestId("sheet"), "requestClose");

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("auto height: pressing the backdrop calls onClose", async () => {
    // Arrange
    const onClose = jest.fn();
    await render(
      <Sheet visible onClose={onClose} height="auto">
        <Text>Body line</Text>
      </Sheet>,
    );

    // Act
    /* screen readers skip the backdrop (the sheet is modal to them) and use Close */
    await fireEvent.press(screen.getByTestId("sheet-backdrop", hidden));

    // Assert
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test("not visible renders nothing", async () => {
    // Arrange + Act
    await render(
      <Sheet visible={false} onClose={() => {}}>
        <Text>Body line</Text>
      </Sheet>,
    );

    // Assert
    expect(screen.queryByText("Body line")).toBeNull();
  });
});

/* a parent that keeps what DateField hands back, as a form would */
function Harness({ onChange, value: initial = null, ...props }) {
  const [value, setValue] = useState(initial);
  return (
    <DateField
      {...props}
      value={value}
      onChange={(iso) => {
        onChange(iso);
        setValue(iso);
      }}
    />
  );
}

describe("DateField", () => {
  afterEach(() => jest.useRealTimers());

  test("a day and 11:30 picked, Done hands back that local time and the field shows it", async () => {
    // Arrange
    const onChange = jest.fn();
    await render(
      <Harness label="Next session" mode="datetime" value={new Date(2026, 11, 10, 9, 0).toISOString()} onChange={onChange} />,
    );
    await fireEvent.press(screen.getByRole("button", { name: /^Next session/ }));

    // Act
    await fireEvent.press(within(screen.getByTestId("date-wheel-day")).getByRole("button", { name: "Mon, Dec 14" }));
    await fireEvent.press(within(screen.getByTestId("date-wheel-hour")).getByRole("button", { name: "11 AM" }));
    await fireEvent.press(within(screen.getByTestId("date-wheel-minute")).getByRole("button", { name: "30" }));
    await fireEvent.press(screen.getByRole("button", { name: "Done" }));

    // Assert
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(new Date(2026, 11, 14, 11, 30).toISOString());
    expect(screen.getByText("Dec 14, 2026, 11:30 AM")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
  });

  test("date mode shows the day alone and has no time wheels", async () => {
    // Arrange
    await render(<DateField label="Applied" mode="date" value="2026-12-14" onChange={() => {}} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: /^Applied/ }));

    // Assert
    expect(screen.getByText("Dec 14, 2026")).toBeOnTheScreen();
    expect(screen.queryByTestId("date-wheel-hour")).toBeNull();
    expect(screen.queryByTestId("date-wheel-minute")).toBeNull();
    expect(screen.getByRole("button", { name: "Done" })).toHaveStyle({ minHeight: 44 });
  });

  test("with today as the minimum, no earlier day is offered", async () => {
    // Arrange
    jest.useFakeTimers({ now: new Date(2026, 11, 9, 10, 0) });
    await render(<DateField label="Due" mode="date" value={null} minimumDate={new Date()} onChange={() => {}} />);

    // Act
    await fireEvent.press(screen.getByRole("button", { name: /^Due/ }));

    // Assert
    const wheel = within(screen.getByTestId("date-wheel-day"));
    expect(wheel.getByRole("button", { name: "Wed, Dec 9" })).toBeOnTheScreen();
    expect(wheel.queryByRole("button", { name: "Tue, Dec 8" })).toBeNull();
    expect(wheel.getAllByRole("button")[0].props.accessibilityLabel).toBe("Wed, Dec 9");
  });
});

describe("ConfirmDialog", () => {
  test("Confirm then Cancel each call their handler once, on 44 pt buttons", async () => {
    // Arrange
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(
      <ConfirmDialog
        visible
        title="Cancel this session?"
        body="The student is told."
        confirmLabel="Cancel session"
        cancelLabel="Keep it"
        destructive
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    // Act
    await fireEvent.press(screen.getByRole("button", { name: "Cancel session" }));
    await fireEvent.press(screen.getByRole("button", { name: "Keep it" }));

    // Assert
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Cancel this session?")).toBeOnTheScreen();
    expect(screen.getByText("The student is told.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Cancel session" })).toHaveStyle({ minHeight: 44 });
    expect(screen.getByRole("button", { name: "Keep it" })).toHaveStyle({ minHeight: 44 });
  });
});

describe("Tiles", () => {
  test("four tiles in two columns make two rows of two, each with label, value and sub", async () => {
    // Arrange
    const tiles = [
      ["Sessions", "12", "this term"],
      ["Students", "8", "seen"],
      ["Coverage", "64%", "of the roster"],
      ["This week", "3", "booked"],
    ];

    // Act
    await render(
      <TileGrid columns={2}>
        {tiles.map(([label, value, sub]) => (
          <StatTile key={label} label={label} value={value} sub={sub} />
        ))}
      </TileGrid>,
    );

    // Assert
    const rows = screen.getAllByTestId("tile-row");
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(within(row).getAllByTestId("stat-tile")).toHaveLength(2);
    for (const [label, value, sub] of tiles) {
      expect(screen.getByText(label)).toBeOnTheScreen();
      expect(screen.getByText(value)).toBeOnTheScreen();
      expect(screen.getByText(sub)).toBeOnTheScreen();
    }
  });

  test("a long single-word label shrinks to fit instead of being cut off", async () => {
    // Arrange
    const label = "Student applications";

    // Act
    await render(<StatTile label={label} value="12" />);

    // Assert
    const text = screen.getByText(label);
    expect(text.props.adjustsFontSizeToFit).toBe(true);
    expect(text.props.minimumFontScale).toBe(0.7);
  });
});
