import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { router } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Effect } from "../components/Effect";
import { formatDateTime } from "../components/advisor/format";
import { ConfirmDialog } from "../components/kit";
import { Body, Card, ErrorText, Eyebrow, Loadable, Screen, Title, styles as ui } from "../components/ui";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";
import { useSession } from "../lib/session";
import { colors, radius } from "../theme";

/* the sections come in one after another, this far apart */
const STAGGER_MS = 90;

/**
 * Profile submissions: the CRUD resource. Students see and edit their own;
 * advisors see everyone's and can also delete (the API enforces both rules).
 */
export function ProfilesScreen({ embedded = false }) {
  const { session } = useSession();
  const isAdvisor = session?.role === "ADVISOR";
  const load = useCallback(() => api.submissions(), []);
  const { data, error, loading, reload } = useLoad(load);
  const [deleteError, setDeleteError] = useState(null);
  const [pending, setPending] = useState(null);

  async function deletePending() {
    const item = pending;
    setPending(null);
    try {
      await api.deleteSubmission(item.id);
      setDeleteError(null);
      reload();
    } catch (e) {
      setDeleteError(e.message);
    }
  }

  const content = (
    <>
      {!embedded && (
        <Effect>
          <Title>{isAdvisor ? "Student profiles" : "My profiles"}</Title>
        </Effect>
      )}
      <Effect delay={STAGGER_MS}>
        <Eyebrow>{isAdvisor ? "All submitted profiles" : "Your submitted profiles"}</Eyebrow>
      </Effect>
      <ErrorText>{deleteError}</ErrorText>

      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(items) =>
          items.length === 0 ? (
            <Effect delay={2 * STAGGER_MS}>
              <Card>
                <Body muted>No profiles yet. Create one to get course recommendations.</Body>
              </Card>
            </Effect>
          ) : (
            items.map((item, i) => (
              <Effect key={item.id} delay={(2 + i) * STAGGER_MS}>
                <Card>
                  <View style={ui.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.heading}>{`${item.major}: ${item.careerGoal}`}</Text>
                      <Body muted>{`GPA ${Number(item.gpa).toFixed(2)} · ${courseCount(item.completedCourses)}`}</Body>
                      {formatDateTime(item.createdAt) !== "" && (
                        <Text style={styles.submitted}>Submitted {formatDateTime(item.createdAt)}</Text>
                      )}
                    </View>
                    <View style={styles.actions}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit profile ${item.id}`}
                        onPress={() => router.push(`/profile/${item.id}`)}
                        style={styles.action}
                      >
                        <Ionicons name="create-outline" size={16} color={colors.ink} />
                        <Text style={styles.actionText}>Edit</Text>
                      </Pressable>
                      {isAdvisor && (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Delete profile ${item.id}`}
                          onPress={() => setPending(item)}
                          style={[styles.action, styles.actionDanger]}
                        >
                          <Ionicons name="trash-outline" size={16} color={colors.danger} />
                          <Text style={[styles.actionText, { color: colors.danger }]}>Delete</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                </Card>
              </Effect>
            ))
          )
        }
      </Loadable>
      <Effect delay={3 * STAGGER_MS}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="New profile"
          onPress={() => router.push("/profile/new")}
          style={styles.newButton}
        >
          <Ionicons name="add" size={20} color="#fff" />
          <Text style={styles.newText}>New profile</Text>
        </Pressable>
      </Effect>
      <ConfirmDialog
        visible={!!pending}
        title="Delete this profile?"
        body={pending ? `${pending.major}: ${pending.careerGoal} will be removed for good. This cannot be undone.` : ""}
        confirmLabel="Delete profile"
        cancelLabel="Keep it"
        destructive
        onConfirm={deletePending}
        onCancel={() => setPending(null)}
      />
    </>
  );

  if (embedded) return <View>{content}</View>;
  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      {content}
    </Screen>
  );
}

/** "None" or an empty list is no courses; otherwise the comma-separated codes are counted. */
function courseCount(completedCourses) {
  const names = String(completedCourses ?? "")
    .split(",")
    .map((c) => c.trim())
    .filter((c) => c && c.toLowerCase() !== "none");
  return `${names.length} completed course${names.length === 1 ? "" : "s"}`;
}

const styles = StyleSheet.create({
  heading: { fontSize: 17, fontWeight: "700", color: colors.ink, marginBottom: 2 },
  actions: { gap: 8, marginLeft: 10 },
  action: {
    minHeight: 44,
    minWidth: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    backgroundColor: colors.surface,
  },
  actionDanger: { borderColor: colors.danger },
  actionText: { fontSize: 14, fontWeight: "600", color: colors.ink },
  newButton: {
    minHeight: 44,
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 18,
    borderRadius: radius,
    backgroundColor: colors.ink,
  },
  newText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  submitted: { fontSize: 11.5, color: colors.muted2, marginTop: 6 },
});
