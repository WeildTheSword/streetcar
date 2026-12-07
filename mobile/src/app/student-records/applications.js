import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Body, Button, Card, ErrorText, Eyebrow, Field, Loadable, Screen, styles as ui } from "../../components/ui";
import {
  APPLICATION_STATUSES,
  Pill,
  StudentPageHeader,
  applicationStatus,
  formatDate,
  todayIsoDate,
} from "../../components/student/StudentPage";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors } from "../../theme";

const BLANK = { company: "", roleTitle: "", status: "applied", appliedOn: "", notes: "" };

/** The checks the API also makes, so most mistakes never leave the phone. */
function problemWith(form) {
  if (!form.company.trim()) return "Enter the company.";
  if (form.company.trim().length > 120) return "Keep the company to 120 characters.";
  if (!form.roleTitle.trim()) return "Enter the role.";
  if (form.roleTitle.trim().length > 160) return "Keep the role to 160 characters.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(form.appliedOn)) return "Enter the date you applied as YYYY-MM-DD.";
  if (form.appliedOn > todayIsoDate()) return "The applied date cannot be in the future.";
  if (form.notes.length > 500) return "Keep the notes to 500 characters.";
  return null;
}

/** Applications: a tracker for every job the student has applied to, with add, edit and delete. */
export default function StudentApplications() {
  const { data, error, loading, reload } = useLoad(api.applications);
  const [form, setForm] = useState(BLANK);
  const [editingId, setEditingId] = useState(null);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [rowError, setRowError] = useState(null);

  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }));

  function startEdit(a) {
    setEditingId(a.id);
    setForm({ company: a.company, roleTitle: a.roleTitle, status: a.status, appliedOn: a.appliedOn, notes: a.notes ?? "" });
    setFormError(null);
  }

  function resetForm() {
    setEditingId(null);
    setForm(BLANK);
    setFormError(null);
  }

  async function save() {
    const problem = problemWith(form);
    if (problem) return setFormError(problem);
    setFormError(null);
    setSaving(true);
    const body = {
      company: form.company.trim(),
      roleTitle: form.roleTitle.trim(),
      status: form.status,
      appliedOn: form.appliedOn,
      notes: form.notes.trim() || null,
    };
    try {
      if (editingId) await api.updateApplication(editingId, body);
      else await api.createApplication(body);
      resetForm();
      await reload();
    } catch (e) {
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(id) {
    setRowError(null);
    setBusyId(id);
    try {
      await api.deleteApplication(id);
      setConfirmingId(null);
      if (editingId === id) resetForm();
      await reload();
    } catch (e) {
      setRowError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  const tally = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s.value, 0]));
  for (const a of data ?? []) if (a.status in tally) tally[a.status] += 1;

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <StudentPageHeader title="Applications" lede="Every role you have applied to, and where each one stands." />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(applications) => (
          <>
            <Card>
              <Eyebrow>Applications by status</Eyebrow>
              <Text style={styles.tally}>
                Total {applications.length} · {APPLICATION_STATUSES.map((s) => `${s.label} ${tally[s.value]}`).join(" · ")}
              </Text>
            </Card>

            <Card>
              <Eyebrow>Tracker · {applications.length} applications</Eyebrow>
              <ErrorText>{rowError}</ErrorText>
              {applications.length === 0 && (
                <Body muted>No applications tracked yet. Add your first one with the form below.</Body>
              )}
              {applications.map((a, i) => (
                <View key={a.id}>
                  {i > 0 && <View style={ui.divider} />}
                  <View style={ui.row}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name}>{a.company}</Text>
                      <Text style={styles.sub}>{a.roleTitle}</Text>
                    </View>
                    <Pill tone={applicationStatus(a.status).tone}>{applicationStatus(a.status).label}</Pill>
                  </View>
                  <Text style={styles.sub}>Applied {formatDate(a.appliedOn)}</Text>
                  {a.notes ? (
                    <Body muted style={{ fontSize: 13, marginTop: 4 }} numberOfLines={2}>
                      {a.notes}
                    </Body>
                  ) : null}
                  {confirmingId === a.id ? (
                    <View style={[ui.row, { marginTop: 8 }]}>
                      <Button
                        title="Confirm delete"
                        variant="danger"
                        busy={busyId === a.id}
                        onPress={() => remove(a.id)}
                        style={styles.small}
                      />
                      <Button title="Keep" variant="secondary" onPress={() => setConfirmingId(null)} style={styles.small} />
                    </View>
                  ) : (
                    <View style={[ui.row, { marginTop: 8 }]}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ${a.company}`}
                        onPress={() => startEdit(a)}
                        style={styles.link}
                      >
                        <Text style={styles.linkText}>Edit</Text>
                      </Pressable>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Delete ${a.company}`}
                        onPress={() => setConfirmingId(a.id)}
                        style={styles.link}
                      >
                        <Text style={styles.linkText}>Delete</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
              ))}
            </Card>

            <Card>
              <Eyebrow>{editingId ? "Edit application" : "Add an application"}</Eyebrow>
              <Field label="Company" value={form.company} onChangeText={set("company")} placeholder="Goldman Sachs" />
              <Field label="Role" value={form.roleTitle} onChangeText={set("roleTitle")} placeholder="IB Summer Analyst" />
              <Text style={ui.label}>Status</Text>
              <View style={styles.chips}>
                {APPLICATION_STATUSES.map((s) => {
                  const on = form.status === s.value;
                  return (
                    <Pressable
                      key={s.value}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`Status ${s.label}`}
                      onPress={() => set("status")(s.value)}
                      style={[styles.chip, on && styles.chipOn]}
                    >
                      <Text style={[styles.chipText, on && { color: "#fff" }]}>{s.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Field
                label="Applied on"
                value={form.appliedOn}
                onChangeText={set("appliedOn")}
                placeholder="YYYY-MM-DD"
                autoCapitalize="none"
                keyboardType="numbers-and-punctuation"
              />
              <Field
                label="Notes"
                value={form.notes}
                onChangeText={set("notes")}
                placeholder="Referral from Sarah Kim"
                multiline
                style={{ minHeight: 70, textAlignVertical: "top" }}
              />
              <ErrorText>{formError}</ErrorText>
              <View style={[ui.row, { marginTop: 8 }]}>
                <Button
                  title={editingId ? "Save changes" : "Add application"}
                  busy={saving}
                  onPress={save}
                  style={{ flex: 1 }}
                />
                {editingId && <Button title="Cancel edit" variant="secondary" onPress={resetForm} style={{ flex: 1 }} />}
              </View>
            </Card>
          </>
        )}
      </Loadable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  tally: { fontSize: 13.5, color: colors.ink2, lineHeight: 20 },
  name: { fontSize: 14.5, fontWeight: "600", color: colors.ink },
  sub: { fontSize: 12, color: colors.muted, marginTop: 2 },
  small: { flex: 1, minHeight: 38, paddingVertical: 8 },
  link: { paddingVertical: 6, paddingRight: 16 },
  linkText: { fontSize: 14, fontWeight: "600", color: colors.burgundy },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontSize: 13, fontWeight: "600", color: colors.ink },
});
