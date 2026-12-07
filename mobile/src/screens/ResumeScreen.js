import { useCallback } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { BackButton } from "../components/BackButton";
import { Body, Card, Loadable, Screen, Title } from "../components/ui";
import { ResumeView } from "../components/resume/ResumeView";
import { api } from "../lib/api";
import { useLoad } from "../lib/useLoad";

/* The resume as the API answers it: the resume, or none (204) wrapped so the page can tell "none"
   from "still loading", and a refusal in words the person can act on. */
async function loadResume(studentId) {
  try {
    return { resume: await api.studentResume(studentId) };
  } catch (e) {
    if (e.status === 403) throw new Error("You do not have permission to view that resume.");
    throw e;
  }
}

/** A student's resume read from their PDF, for an advisor, an alum they are talking to, or the student. */
export default function ResumeScreen() {
  const { studentId } = useLocalSearchParams();
  const load = useCallback(() => loadResume(studentId), [studentId]);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <View style={{ gap: 6 }}>
        <BackButton />
        <Title>Resume</Title>
      </View>
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {({ resume }) =>
          resume ? (
            <ResumeView resume={resume} />
          ) : (
            <Card>
              <Body muted>No resume on file.</Body>
            </Card>
          )
        }
      </Loadable>
    </Screen>
  );
}
