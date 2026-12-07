import { useCallback, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Effect } from "../components/Effect";
import { formatDateTime } from "../components/advisor/format";
import { Body, Button, Card, ErrorText, Eyebrow, Loadable, Screen, Title, styles as ui } from "../components/ui";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import { useSession } from "../lib/session";
import { colors } from "../theme";

/* the sections come in one after another, this far apart */
const STAGGER_MS = 90;

/**
 * Profile submissions: the CRUD resource. Students see and edit their own;
 * advisors see everyone's and can also delete (the API enforces both rules).
 */
export function ProfilesScreen() {
  const { session } = useSession();
  const isAdvisor = session?.role === "ADVISOR";
  const load = useCallback(() => api.submissions(), []);
  const { data, error, loading, reload } = useLoad(load);
  const [deleteError, setDeleteError] = useState(null);

  function confirmDelete(item) {
    Alert.alert("Delete this profile?", `${item.major} · ${item.careerGoal}`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await api.deleteSubmission(item.id);
            setDeleteError(null);
            reload();
          } catch (e) {
            setDeleteError(e.message);
          }
        },
      },
    ]);
  }

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <Effect>
        <Title>{isAdvisor ? "Student profiles" : "My profiles"}</Title>
      </Effect>
      <Effect delay={STAGGER_MS}>
        <Body muted>
          {isAdvisor
            ? "Every submitted academic profile. Tap one to edit it."
            : "Your GPA, completed courses, major and career goal: what Streetcar recommends from."}
        </Body>
      </Effect>
      <Effect delay={2 * STAGGER_MS}>
        <Button title="New profile" onPress={() => router.push("/profile/new")} />
      </Effect>
      <ErrorText>{deleteError}</ErrorText>

      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(items) =>
          items.length === 0 ? (
            <Effect delay={3 * STAGGER_MS}>
              <Card>
                <Body muted>No profiles yet. Create one to get course recommendations.</Body>
              </Card>
            </Effect>
          ) : (
            items.map((item, i) => (
              <Effect key={item.id} delay={(3 + i) * STAGGER_MS}>
              <Pressable onPress={() => router.push(`/profile/${item.id}`)}>
                {({ pressed }) => (
                  <Card style={pressed && { opacity: 0.8 }}>
                    <View style={ui.row}>
                      <View style={{ flex: 1 }}>
                        <Eyebrow>Profile #{item.id}</Eyebrow>
                        <Text style={styles.heading}>{item.careerGoal}</Text>
                        <Body muted>{item.major}</Body>
                      </View>
                      <View style={styles.gpa}>
                        <Text style={styles.gpaValue}>{Number(item.gpa).toFixed(2)}</Text>
                        <Text style={styles.gpaLabel}>GPA</Text>
                      </View>
                    </View>
                    <View style={ui.divider} />
                    <Body style={{ fontSize: 13.5 }}>{item.completedCourses}</Body>
                    {formatDateTime(item.createdAt) !== "" && (
                      <Text style={styles.submitted}>Submitted {formatDateTime(item.createdAt)}</Text>
                    )}
                    <View style={[ui.row, { marginTop: 12, gap: 4 }]}>
                      <Ionicons name="create-outline" size={16} color={colors.muted} />
                      <Text style={styles.action}>Edit</Text>
                      {isAdvisor && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete profile ${item.id}`}
                          onPress={() => confirmDelete(item)}
                          hitSlop={10}
                          style={[ui.row, { marginLeft: "auto", gap: 4 }]}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                          <Text style={[styles.action, { color: colors.danger }]}>Delete</Text>
                        </Pressable>
                      )}
                    </View>
                  </Card>
                )}
              </Pressable>
              </Effect>
            ))
          )
        }
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { fontSize: 17, fontWeight: "600", color: colors.ink, marginBottom: 2 },
  gpa: { alignItems: "center", paddingHorizontal: 10 },
  gpaValue: { fontSize: 22, fontWeight: "700", color: colors.burgundy },
  gpaLabel: { fontSize: 10.5, color: colors.muted2, letterSpacing: 1 },
  action: { fontSize: 13, color: colors.muted },
  submitted: { fontSize: 11.5, color: colors.muted2, marginTop: 6 },
});
