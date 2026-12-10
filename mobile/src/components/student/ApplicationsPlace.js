import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Body, Button, Card, ErrorText, Eyebrow, Loadable, Screen } from "../ui";
import { DateField, HeroHeader, Segmented, Sheet } from "../kit";
import { APPLICATION_STATUSES, Pill, applicationStatus, formatDate, todayIsoDate } from "./StudentPage";
import { api } from "../../lib/api";
import { useLoad } from "../../lib/useLoad";
import { colors, radius, type } from "../../theme";

/* A new application starts as applied today, as the frame draws it. */
const blank = () => ({ company: "", roleTitle: "", status: "applied", appliedOn: todayIsoDate(), notes: "" });

/** The checks the API also makes, so most mistakes never leave the phone. */
function problemWith(form) {
  if (!form.company.trim()) return "Enter the company.";
  if (form.company.trim().length > 120) return "Keep the company to 120 characters.";
  if (!form.roleTitle.trim()) return "Enter the role.";
  if (form.roleTitle.trim().length > 160) return "Keep the role to 160 characters.";
  if (!form.appliedOn) return "Choose the date you applied.";
  if (form.appliedOn > todayIsoDate()) return "The applied date cannot be in the future.";
  if (form.notes.length > 500) return "Keep the notes to 500 characters.";
  return null;
}

/** The five counts as one strip: Total, then one per status. */
function StatusStrip({ applications }) {
  const tally = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s.value, 0]));
  for (const a of applications) if (a.status in tally) tally[a.status] += 1;
  const tiles = [{ label: "Total", value: applications.length }, ...APPLICATION_STATUSES.map((s) => ({ label: s.label, value: tally[s.value] }))];
  return (
    <View testID="status-strip" accessibilityLabel="Applications by status" style={styles.strip}>
      {tiles.map((tile, i) => (
        <View
          key={tile.label}
          testID="status-tile"
          accessible
          accessibilityLabel={`${tile.label}, ${tile.value}`}
          style={[styles.tile, i > 0 && styles.tileRule]}
        >
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={styles.tileLabel}>
            {tile.label}
          </Text>
          <Text style={styles.tileValue}>{tile.value}</Text>
        </View>
      ))}
    </View>
  );
}

/** A labelled text box of the sheet's form. */
function Input({ label, multiline, ...input }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted2}
        multiline={multiline}
        style={[styles.input, multiline && { minHeight: 90, textAlignVertical: "top" }]}
        {...input}
      />
    </View>
  );
}

/** Add an application, or Edit application with its row filled in: the web's side form as a sheet. */
function ApplicationSheet({ editing, form, setForm, error, saving, onSave, onClose }) {
  const set = (field) => (value) => setForm((prev) => ({ ...prev, [field]: value }));
  return (
    <Sheet visible onClose={onClose} title={editing ? "Edit application" : "Add an application"}>
      <View style={{ gap: 16 }}>
        <Input label="Company" value={form.company} onChangeText={set("company")} placeholder="Goldman Sachs" />
        <Input label="Role" value={form.roleTitle} onChangeText={set("roleTitle")} placeholder="IB Summer Analyst" />
        <View style={{ gap: 6 }}>
          <Text style={styles.label}>Status</Text>
          <Segmented
            accessibilityLabel="Status"
            options={APPLICATION_STATUSES.map((s) => ({ key: s.value, label: s.label }))}
            value={form.status}
            onChange={set("status")}
          />
        </View>
        <DateField label="Applied on" mode="date" value={form.appliedOn} onChange={set("appliedOn")} />
        <Input label="Notes" value={form.notes} onChangeText={set("notes")} placeholder="Referral from Sarah Kim" multiline />
        <ErrorText>{error}</ErrorText>
        {editing ? (
          <View style={styles.pair}>
            <Button title="Save changes" busy={saving} onPress={onSave} style={[styles.target, { flex: 1 }]} />
            <Button title="Cancel" variant="secondary" onPress={onClose} style={[styles.target, { flex: 1 }]} />
          </View>
        ) : (
          <>
            <AddButton onPress={onSave} busy={saving} />
            <Body muted>Applications are added here, and only here.</Body>
          </>
        )}
      </View>
    </Sheet>
  );
}

/** "+ Add application", black and full width. */
function AddButton({ onPress, busy }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Add application"
      accessibilityState={{ disabled: !!busy }}
      disabled={busy}
      onPress={onPress}
      style={styles.add}
    >
      <Ionicons name="add" size={20} color="#fff" />
      <Text style={styles.addText}>Add application</Text>
    </Pressable>
  );
}

/** An icon button at the 44 pt target, named for its row. */
function IconButton({ icon, label, onPress }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.icon}>
      <Ionicons name={icon} size={20} color={colors.muted} />
    </Pressable>
  );
}

/** One application in the tracker: company, role, status pill and date, with Edit and Delete, or Confirm delete and Cancel. */
function Row({ application: a, confirming, busy, onEdit, onAskDelete, onConfirm, onCancel }) {
  const status = applicationStatus(a.status);
  return (
    <View testID={`application-${a.id}`} style={styles.row}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.company}>{a.company}</Text>
        <Text style={styles.role}>{a.roleTitle}</Text>
        <View style={styles.rowMeta}>
          <Pill tone={status.tone}>{status.label}</Pill>
          <Text style={styles.date}>Applied {formatDate(a.appliedOn)}</Text>
        </View>
        {a.notes ? (
          <Text numberOfLines={1} style={styles.notes}>
            {a.notes}
          </Text>
        ) : null}
      </View>
      {confirming ? (
        <View style={styles.confirm}>
          <Button title="Confirm delete" variant="danger" busy={busy} onPress={onConfirm} style={[styles.target, styles.small]} />
          <Button title="Cancel" variant="secondary" onPress={onCancel} style={[styles.target, styles.small]} />
        </View>
      ) : (
        <View style={styles.actions}>
          <IconButton icon="pencil-outline" label={`Edit ${a.company}`} onPress={onEdit} />
          <IconButton icon="trash-outline" label={`Delete ${a.company}`} onPress={onAskDelete} />
        </View>
      )}
    </View>
  );
}

/** The Applications tab: the counts by status, Add application, and the tracker with Edit and Delete on each row. */
export function ApplicationsPlace() {
  const { data, error, loading, reload } = useLoad(api.applications);
  const [sheet, setSheet] = useState(null); // null, or { editingId } while the sheet is open
  const [form, setForm] = useState(blank);
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [rowError, setRowError] = useState(null);

  function openAdd() {
    setForm(blank());
    setFormError(null);
    setSheet({ editingId: null });
  }

  function openEdit(a) {
    setForm({ company: a.company, roleTitle: a.roleTitle, status: a.status, appliedOn: a.appliedOn, notes: a.notes ?? "" });
    setFormError(null);
    setSheet({ editingId: a.id });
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
      if (sheet.editingId) await api.updateApplication(sheet.editingId, body);
      else await api.createApplication(body);
      setSheet(null);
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
      await reload();
    } catch (e) {
      setRowError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen refreshing={loading && !!data} onRefresh={reload}>
      <HeroHeader
        title="APPLICATIONS."
        subline="EVERY JOB YOU HAVE APPLIED TO, AND WHERE IT STANDS."
        lede="Every firm you applied to, and where each one stands. Add, edit or delete one here."
        art={null}
      />
      <View style={styles.rule} />
      <Loadable loading={loading} error={error} data={data} onRetry={reload}>
        {(applications) => (
          <>
            <StatusStrip applications={applications} />
            <AddButton onPress={openAdd} />
            <Card>
              <View style={styles.trackerHead}>
                <Eyebrow style={{ marginBottom: 0 }}>Tracker</Eyebrow>
                <Text style={styles.meta}>
                  {applications.length} {applications.length === 1 ? "application" : "applications"}
                </Text>
              </View>
              <ErrorText>{rowError}</ErrorText>
              {applications.length === 0 ? (
                <Body muted style={{ marginTop: 12 }}>
                  No applications tracked yet. Add your first one with the form.
                </Body>
              ) : null}
              {applications.map((a) => (
                <Row
                  key={a.id}
                  application={a}
                  confirming={confirmingId === a.id}
                  busy={busyId === a.id}
                  onEdit={() => openEdit(a)}
                  onAskDelete={() => setConfirmingId(a.id)}
                  onConfirm={() => void remove(a.id)}
                  onCancel={() => setConfirmingId(null)}
                />
              ))}
            </Card>
          </>
        )}
      </Loadable>
      {sheet ? (
        <ApplicationSheet
          editing={!!sheet.editingId}
          form={form}
          setForm={setForm}
          error={formError}
          saving={saving}
          onSave={() => void save()}
          onClose={() => setSheet(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rule: { height: 2, backgroundColor: colors.ink, marginHorizontal: -16, marginBottom: 4 },
  strip: {
    flexDirection: "row",
    paddingVertical: 14,
    paddingHorizontal: 4,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.hairline,
    backgroundColor: colors.surface,
  },
  tile: { flex: 1, paddingHorizontal: 8 },
  tileRule: { borderLeftWidth: 1, borderLeftColor: colors.hairline },
  tileLabel: { ...type.eyebrow, fontSize: 10, letterSpacing: 1 },
  tileValue: { marginTop: 6, fontSize: 26, fontWeight: "800", letterSpacing: -0.6, color: colors.ink, fontVariant: ["tabular-nums"] },
  add: {
    minHeight: 44,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: radius,
    backgroundColor: colors.ink,
  },
  addText: { fontSize: 16, fontWeight: "600", color: "#fff" },
  trackerHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  meta: { fontSize: 13, color: colors.muted },
  row: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: colors.hairline },
  company: { fontSize: 16, fontWeight: "700", color: colors.ink },
  role: { fontSize: 14, color: colors.muted },
  rowMeta: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 10, marginTop: 4 },
  date: { fontSize: 13, color: colors.muted },
  notes: { marginTop: 2, fontSize: 12, color: colors.muted2 },
  actions: { flexDirection: "row" },
  icon: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  confirm: { gap: 8 },
  small: { paddingVertical: 8, paddingHorizontal: 14 },
  target: { minHeight: 44 },
  pair: { flexDirection: "row", gap: 10 },
  label: { fontSize: 14, fontWeight: "600", color: colors.ink2 },
  input: {
    borderWidth: 1,
    borderColor: colors.hairlineStrong,
    borderRadius: radius,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: colors.ink,
  },
});
