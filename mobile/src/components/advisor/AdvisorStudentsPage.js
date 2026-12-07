import { Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { Body, Card, Eyebrow, Loadable, Screen, Title, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { Initials, text } from "./parts";
import { initialsOf } from "./format";

const load = () => api.advisorStudents();

/** My Students: every student account, and any one of them opened in full. */
export function AdvisorStudentsPage() {
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <View>
        <Title>My Students</Title>
        <Body muted>Every student account in the database. Choose one to open their record.</Body>
      </View>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(students) => (
          <Card>
            <Eyebrow>{students.length} accounts</Eyebrow>
            {students.length === 0 && <Body muted>No student accounts yet.</Body>}
            {students.map((s, i) => (
              <View key={s.id}>
                {i > 0 && <View style={ui.divider} />}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${s.name}`}
                  onPress={() => router.push({ pathname: "/advisor-records/student", params: { id: String(s.id) } })}
                  style={ui.row}
                >
                  <Initials>{initialsOf(s.name)}</Initials>
                  <View style={{ flex: 1 }}>
                    <Text style={text.itemTitle}>{s.name}</Text>
                    <Text style={text.sub}>{s.email}</Text>
                  </View>
                  <Text style={text.meta}>{s.submissionCount} profiles</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        )}
      </Loadable>
    </Screen>
  );
}
