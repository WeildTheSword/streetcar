import { AccessibilityInfo } from "react-native";

// Tests run as if Reduce Motion were on: animations hold still, and a screen
// that waits for its entrance (sign-in) is usable from its first render. A
// test about motion turns it off for itself with its own spy.
beforeEach(() => {
  jest.spyOn(AccessibilityInfo, "isReduceMotionEnabled").mockResolvedValue(true);
});

/* the saved courses and the goal are shared in memory across the app; start each test from the server */
beforeEach(() => {
  require("../lib/useSchedule").forgetSchedules();
  require("../lib/useGoal").forgetGoals();
  require("../lib/useCharacter").forgetCharacters();
});

/* so is the list of past courses read from the degree audit */
beforeEach(() => {
  require("../lib/useCompletedCourses").forgetCompletedCourses();
});

/* and so is whether Dawn's tour is due or seen, kept in the keychain */
beforeEach(async () => {
  await require("../lib/useGuide").forgetTours();
});

/* a GET that gets no answer is retried for up to three minutes; no test waits that long,
   so unless it says otherwise the first failure is final */
beforeEach(() => {
  require("../lib/api").setWakeBudget(0);
});

/* and so are the boxes Dawn's tour measures for the places it points at */
beforeEach(() => {
  require("../components/dawn/targets").forgetTourTargets();
});

/* and so is whether the advisor's character tip is due or seen, kept in the keychain */
beforeEach(async () => {
  await require("../lib/characterTip").forgetCharacterTips();
});
