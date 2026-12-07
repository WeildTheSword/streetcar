import { useCallback } from "react";
import { Text, View } from "react-native";
import { AlumniIcon } from "../character/AlumniIcon";
import { router, useLocalSearchParams } from "expo-router";
import { Body, Button, Card, Loadable, Screen, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { MessageButton } from "../chat/MessageButton";
import { Empty, Initials, PageHead, Panel, Pill, text } from "./parts";
import { formatDate, formatDateTime, initialsOf } from "./format";
import { applicationStatus } from "./status";

function Submissions({ items }) {
  return (
    <Panel title="Submitted profiles" meta={`${items.length} on file`}>
      {items.length === 0 && <Empty>No profiles submitted yet.</Empty>}
      {items.map((s, i) => (
        <View key={s.id}>
          {i > 0 && <View style={ui.divider} />}
          <Text style={text.itemTitle}>
            {s.major}: {s.careerGoal}
          </Text>
          <Text style={text.sub}>
            GPA {s.gpa} · Completed {s.completedCourses}
          </Text>
          <Text style={text.meta}>Submitted {formatDateTime(s.createdAt)}</Text>
        </View>
      ))}
    </Panel>
  );
}

function Applications({ items }) {
  return (
    <Panel title="Applications" meta={`${items.length} tracked`}>
      {items.length === 0 && <Empty>No applications tracked yet.</Empty>}
      {items.map((a, i) => {
        const status = applicationStatus(a.status);
        return (
          <View key={a.id}>
            {i > 0 && <View style={ui.divider} />}
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Text style={text.itemTitle}>
                  {a.company} · {a.roleTitle}
                </Text>
                {a.notes ? <Text style={text.sub} numberOfLines={2}>{a.notes}</Text> : null}
                <Text style={text.meta}>{formatDate(a.appliedOn)}</Text>
              </View>
              <Pill tone={status.tone}>{status.label}</Pill>
            </View>
          </View>
        );
      })}
    </Panel>
  );
}

function Resume({ resume }) {
  const sections = resume
    ? [["Summary", resume.summary], ["Experience", resume.experience], ["Skills", resume.skills]].filter(([, t]) => t)
    : [];
  return (
    <Panel title="Resume" meta={resume?.updatedAt ? `Updated ${formatDateTime(resume.updatedAt)}` : undefined}>
      {!resume ? (
        <Empty>No resume on file.</Empty>
      ) : (
        <View style={{ gap: 8 }}>
          <Text style={text.itemTitle}>{resume.headline}</Text>
          {sections.map(([label, body]) => (
            <View key={label}>
              <Text style={text.meta}>{label}</Text>
              <Body style={{ fontSize: 13 }}>{body}</Body>
            </View>
          ))}
        </View>
      )}
    </Panel>
  );
}

function Conversations({ items }) {
  return (
    <Panel title="Talking to" meta={`${items.length} alumni`}>
      {items.length === 0 && <Empty>No alumni conversations yet.</Empty>}
      {items.map((c, i) => (
        <View key={`${c.name}-${c.time}`}>
          {i > 0 && <View style={ui.divider} />}
          <View style={ui.row}>
            <AlumniIcon name={c.name} character={c.character} size={34} />
            <View style={{ flex: 1 }}>
              <Text style={text.itemTitle}>{c.name}</Text>
              <Text style={text.sub}>{c.role}</Text>
              <Text style={text.sub} numberOfLines={2}>{c.snippet}</Text>
            </View>
            <Pill>{c.statusLabel}</Pill>
          </View>
        </View>
      ))}
    </Panel>
  );
}

function Appointments({ items }) {
  return (
    <Panel title="Appointments" meta={`${items.length} booked`}>
      {items.length === 0 && <Empty>No appointments booked.</Empty>}
      {items.map((a, i) => (
        <View key={a.id}>
          {i > 0 && <View style={ui.divider} />}
          <Text style={text.itemTitle}>{formatDateTime(a.startsAt)}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
            {a.tags.map((t) => (
              <Pill key={t}>{t}</Pill>
            ))}
          </View>
        </View>
      ))}
    </Panel>
  );
}

/** One student's account as the advisor sees it: details, profiles, applications, resume, conversations and appointments. */
export function StudentDetailPage() {
  const { id } = useLocalSearchParams();
  const load = useCallback(() => api.advisorStudent(id), [id]);
  const { data, error, loading, reload } = useLoad(load);

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Student record" />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(s) => (
          <>
            <Card>
              <View style={ui.row}>
                <Initials>{initialsOf(s.name)}</Initials>
                <View style={{ flex: 1 }}>
                  <Text style={text.itemTitle}>{s.name}</Text>
                  <Text style={text.sub}>
                    {s.email}
                    {s.classYear ? ` · ${s.classYear}` : ""}
                  </Text>
                </View>
              </View>
              {/^\d+$/.test(String(id)) ? (
                <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 10, marginTop: 12 }}>
                  <MessageButton target={{ studentId: Number(id) }} style={{ alignItems: "flex-start" }} />
                  {/* only when a resume read from a PDF is on file */}
                  {s.hasResume ? (
                    <Button
                      title="View resume"
                      variant="secondary"
                      onPress={() => router.push(`/resumes/${id}`)}
                      style={{ minHeight: 34, paddingVertical: 6, paddingHorizontal: 14 }}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>
            <Submissions items={s.submissions ?? []} />
            <Applications items={s.applications ?? []} />
            <Resume resume={s.resume ?? null} />
            <Conversations items={s.conversations ?? []} />
            <Appointments items={s.appointments ?? []} />
          </>
        )}
      </Loadable>
    </Screen>
  );
}
