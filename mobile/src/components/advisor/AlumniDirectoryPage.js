import { useState } from "react";
import { Text, View } from "react-native";
import { AlumniIcon } from "../character/AlumniIcon";
import { Field, Loadable, Screen, styles as ui } from "../ui";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { MessageButton } from "../chat/MessageButton";
import { Empty, PageHead, Panel, text } from "./parts";

const load = () => api.advisorAlumni();

const matches = (alum, query) =>
  [alum.name, alum.school, alum.currentRole, alum.city].filter(Boolean).some((f) => f.toLowerCase().includes(query));

/** Alumni Database: every alumni account, searchable by name, school, role or city. */
export function AlumniDirectoryPage() {
  const { data, error, loading, reload } = useLoad(load);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <PageHead title="Alumni Database" lede="Alumni with Streetcar accounts, and how many students each is talking to." />
      <Field label="Search alumni" placeholder="Search name, school, role or city" value={query} onChangeText={setQuery} autoCapitalize="none" style={{ marginBottom: 0 }} />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(alumni) => {
          const shown = alumni.filter((a) => matches(a, q));
          return (
            <Panel title="Alumni" meta={`${shown.length} of ${alumni.length}`}>
              {shown.length === 0 && <Empty>No alumni match that search.</Empty>}
              {shown.map((a, i) => (
                <View key={a.id}>
                  {i > 0 && <View style={ui.divider} />}
                  <View style={ui.row}>
                    <AlumniIcon name={a.name} id={a.id} character={a.character} />
                    <View style={{ flex: 1 }}>
                      <Text style={text.itemTitle}>
                        {a.name} &apos;{String(a.gradYear).slice(-2)}
                      </Text>
                      <Text style={text.sub}>
                        {[a.school, a.email].filter(Boolean).join(" · ")}
                      </Text>
                      <Text style={text.sub}>
                        {a.currentRole} · {a.city}
                      </Text>
                    </View>
                    <Text style={text.meta}>{a.studentCount} students</Text>
                  </View>
                  <MessageButton target={{ alumnusId: a.id }} style={{ alignItems: "flex-start", marginTop: 8 }} />
                </View>
              ))}
            </Panel>
          );
        }}
      </Loadable>
    </Screen>
  );
}
