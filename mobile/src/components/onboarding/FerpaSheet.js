import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors } from "../../theme";

const GRANTS = [
  { title: "Your degree audit", body: "Courses, grades, credits, GPA, major, and expected graduation, read directly from the registrar." },
  { title: "What you tell Streetcar", body: "Your career goal, the firms on your list, and anything you ask it to weigh." },
  { title: "What you do here", body: "Alumni you reach out to, applications you log, and the advising sessions you book." },
];

const CONTROLS = [
  "Revoke access at any time in Settings. Reading stops immediately.",
  "Every lookup is written to an audit trail you can read: who opened your record, when, and why.",
  "Nothing goes to an employer unless you send it.",
  "Your data is never sold, and never shared outside the university's authorization.",
];

/** "What is FERPA?": a link that opens the plain-language explanation of the
 *  authorization (the website's FerpaDialog) in a sheet with a Close button. */
export function FerpaSheet() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <Pressable accessibilityRole="link" accessibilityLabel="What is FERPA?" onPress={() => setOpen(true)} hitSlop={8}>
        <Text style={styles.link}>What is FERPA?</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
        <SafeAreaView accessibilityViewIsModal accessibilityLabel="What is FERPA" style={styles.sheet}>
          <View style={styles.bar}>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={close} hitSlop={8}>
              <Text style={styles.close}>Close</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>What you&apos;re authorizing</Text>
            <Text style={styles.lede}>The plain-language version. Worth two minutes before you agree.</Text>

            <Text style={styles.h}>FERPA, briefly</Text>
            <Text style={styles.p}>
              The Family Educational Rights and Privacy Act is the 1974 federal law that protects your education records. The
              default is that Tulane cannot hand your transcript to anyone without your written consent.
            </Text>

            <Text style={styles.h}>The school-official exception</Text>
            <Text style={styles.p}>
              FERPA lets the university share records with a contractor performing a service it would otherwise do itself (here,
              career advising) provided that contractor stays under the university&apos;s direct control and cannot pass your record on
              to anyone else. That is the authorization Streetcar operates under, and it is the same basis your advisor already
              works from.
            </Text>

            <Text style={styles.h}>What Streetcar reads</Text>
            {GRANTS.map((grant) => (
              <View key={grant.title} style={{ marginTop: 8 }}>
                <Text style={styles.h2}>{grant.title}</Text>
                <Text style={styles.p}>{grant.body}</Text>
              </View>
            ))}

            <View style={styles.trade}>
              <Text style={styles.h}>Identified, not anonymized, and why that matters</Text>
              <Text style={styles.p}>
                This is the part worth reading twice. Your record stays attached to your name. Streetcar is not looking at an
                anonymous row in a dataset. It is looking at you.
              </Text>
              <Text style={[styles.p, { marginTop: 8 }]}>
                Anonymized data could only tell you what tended to work for students who looked roughly like you. Identified data is
                what lets Streetcar rank courses against your actual transcript, hand your advisor a pre-brief on the specific thing
                you are stuck on, and introduce you to the particular alum who took the path you want. That is the exchange: you give
                up some privacy, and the work of landing the internship and the job gets materially easier.
              </Text>
              <Text style={[styles.p, { marginTop: 8 }]}>
                If you are not comfortable with that, do not sign it. The system is useful without being mandatory, and declining
                does not affect your standing or your access to normal advising.
              </Text>
            </View>

            <Text style={styles.h}>What you keep control of</Text>
            {CONTROLS.map((item) => (
              <Text key={item} style={[styles.p, { marginTop: 6 }]}>{`•  ${item}`}</Text>
            ))}

            <Text style={styles.foot}>
              This is a plain-language summary for the pilot, not the legal text. The full authorization and Tulane&apos;s FERPA notice govern.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  link: { marginTop: 8, fontSize: 13, fontWeight: "600", color: "#2563eb", textDecorationLine: "underline" },
  sheet: { flex: 1, backgroundColor: colors.canvas },
  bar: { flexDirection: "row", justifyContent: "flex-end", paddingHorizontal: 20, paddingTop: 12 },
  close: { fontSize: 16, fontWeight: "600", color: colors.burgundy },
  content: { padding: 20, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.6, color: colors.ink },
  lede: { marginTop: 4, marginBottom: 8, fontSize: 14, color: colors.muted },
  h: { marginTop: 18, fontSize: 15, fontWeight: "700", color: colors.ink },
  h2: { fontSize: 14, fontWeight: "600", color: colors.ink },
  p: { marginTop: 4, fontSize: 14, lineHeight: 20, color: colors.ink2 },
  trade: { marginTop: 18, padding: 14, borderRadius: 10, borderWidth: 1, borderColor: "#f3e7c4", backgroundColor: "#fbf6e6" },
  foot: { marginTop: 22, paddingTop: 14, borderTopWidth: 1, borderTopColor: colors.hairline, fontSize: 12, lineHeight: 18, color: colors.muted },
});
