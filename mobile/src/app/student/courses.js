import { useCallback, useMemo, useState } from "react";
import { StyleSheet, Text, TextInput } from "react-native";
import { Body, Card, Loadable, Screen, Title } from "../../components/ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors, radius } from "../../theme";

/** The course catalogue, read from the courses table through GET /courses. */
export default function Courses() {
  const load = useCallback(() => api.courses(), []);
  const { data, error, loading, reload } = useLoad(load);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!data || !q) return data;
    return data.filter((c) => `${c.code} ${c.title} ${c.description}`.toLowerCase().includes(q));
  }, [data, query]);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <Title>Course catalogue</Title>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Search by code, title or topic"
        placeholderTextColor={colors.muted2}
        style={styles.search}
        autoCorrect={false}
      />
      <Loadable loading={loading} error={error} data={filtered} onRetry={reload}>
        {(courses) =>
          courses.length === 0 ? (
            <Body muted>No courses match that search.</Body>
          ) : (
            courses.map((c) => (
              <Card key={c.id}>
                <Text style={styles.code}>{c.code}</Text>
                <Text style={styles.title}>{c.title}</Text>
                <Body muted style={{ marginTop: 4 }}>{c.description}</Body>
              </Card>
            ))
          )
        }
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.ink,
  },
  code: { fontSize: 12, fontWeight: "700", letterSpacing: 1, color: colors.burgundy },
  title: { fontSize: 16, fontWeight: "600", color: colors.ink, marginTop: 2 },
});
