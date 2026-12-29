import React, { createContext, useContext, useId } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch as NativeSwitch, Text, TextInput, View } from "react-native";
import type { PressableProps, TextInputProps, ViewStyle } from "react-native";
import { tokens } from "./tokens.native";

type Theme = "light" | "dark";
type Tone = "neutral" | "info" | "success" | "warning" | "danger";
const ThemeContext = createContext<Theme>("dark");

export function ThemeProvider({ theme = "dark", children }: { theme?: Theme; children: React.ReactNode }) {
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

function useColors() {
  return tokens.colors[useContext(ThemeContext)];
}

export function Button({
  label,
  loading = false,
  variant = "primary",
  disabled,
  style,
  ...props
}: PressableProps & { label: string; loading?: boolean; variant?: "primary" | "secondary" | "danger" }) {
  const c = useColors();
  const backgroundColor =
    variant === "danger" ? c.danger : variant === "secondary" ? c.secondary : c.primary;
  const color = variant === "danger" ? c.onDanger : variant === "secondary" ? c.onSecondary : c.onPrimary;
  return (
    <Pressable
      {...props}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel || label}
      accessibilityState={{ disabled: Boolean(disabled || loading), busy: loading }}
      style={(state) => [
        styles.button,
        { backgroundColor, opacity: disabled || loading ? 0.6 : state.pressed ? 0.85 : 1 },
        typeof style === "function" ? style(state) : style,
      ]}
    >
      {loading && <ActivityIndicator color={color} />}
      <Text style={[styles.label, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function TextField({
  label,
  hint,
  error,
  style,
  ...props
}: TextInputProps & { label: string; hint?: string; error?: string }) {
  const c = useColors();
  const id = useId();
  return (
    <View style={styles.stack}>
      <Text nativeID={id} style={[styles.label, { color: c.text }]}>{label}</Text>
      <TextInput
        {...props}
        accessibilityLabel={props.accessibilityLabel || label}
        placeholderTextColor={c.textMuted}
        style={[
          styles.input,
          { backgroundColor: c.surface, color: c.text, borderColor: error ? c.danger : c.border },
          style,
        ]}
      />
      {hint && <Text style={[styles.hint, { color: c.textMuted }]}>{hint}</Text>}
      {error && (
        <Text accessibilityLiveRegion="polite" style={[styles.hint, { color: c.danger }]}>
          {error}
        </Text>
      )}
    </View>
  );
}

export function TextArea(props: TextInputProps & { label: string; hint?: string; error?: string }) {
  return <TextField {...props} multiline numberOfLines={3} style={[{ minHeight: 88, textAlignVertical: "top" }, props.style]} />;
}

export function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      {title && (
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
          {title}
        </Text>
      )}
      {children}
    </View>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  const c = useColors();
  const color = tone === "neutral" ? c.text : c[tone];
  const backgroundColor =
    tone === "neutral" ? c.surfaceMuted : c[(tone + "Bg") as "infoBg" | "successBg" | "warningBg" | "dangerBg"];
  return (
    <View style={[styles.badge, { backgroundColor }]}>
      <Text style={[styles.hint, { color, fontWeight: "700" }]}>{label}</Text>
    </View>
  );
}

export function FounderBadge({ label = "Taller Fundador" }: { label?: string }) {
  return <Badge label={`★ ${label}`} tone="warning" />;
}

export function Alert({
  title,
  message,
  tone = "info",
}: {
  title: string;
  message: string;
  tone?: Exclude<Tone, "neutral">;
}) {
  const c = useColors();
  const backgroundColor = c[(tone + "Bg") as "infoBg" | "successBg" | "warningBg" | "dangerBg"];
  return (
    <View
      accessibilityLiveRegion={tone === "danger" ? "assertive" : "polite"}
      style={[styles.card, { backgroundColor, borderColor: c[tone] }]}
    >
      <Text style={[styles.label, { color: c[tone] }]}>{title}</Text>
      <Text style={[styles.body, { color: c[tone] }]}>{message}</Text>
    </View>
  );
}

export function Progress({ label, value }: { label: string; value?: number }) {
  const c = useColors();
  const percent = value === undefined ? undefined : Math.min(100, Math.max(0, value));
  const width = (percent === undefined ? "100%" : String(percent) + "%") as ViewStyle["width"];
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={percent === undefined ? { text: "Procesando" } : { min: 0, max: 100, now: percent }}
      style={styles.stack}
    >
      <Text style={[styles.hint, { color: c.text }]}>{label}</Text>
      <View style={[styles.track, { backgroundColor: c.surfaceMuted }]}>
        <View style={[styles.bar, { width, backgroundColor: c.primary, opacity: percent === undefined ? 0.5 : 1 }]} />
      </View>
    </View>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.surfaceMuted, borderColor: c.border }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{title}</Text>
      <Text style={[styles.body, { color: c.textMuted }]}>{description}</Text>
      {action}
    </View>
  );
}

export function SwitchField({
  label,
  value,
  onValueChange,
  disabled = false,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <Text style={[styles.body, { color: c.text, flex: 1 }]}>{label}</Text>
      <NativeSwitch
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        accessibilityLabel={label}
        accessibilityState={{ checked: value, disabled }}
        trackColor={{ false: c.border, true: c.primary }}
      />
    </View>
  );
}

export function Money({
  amountLabel,
  currency,
  pendingLabel = "Importe por confirmar",
}: {
  amountLabel?: string | null;
  currency?: string;
  pendingLabel?: string;
}) {
  const c = useColors();
  return (
    <Text style={[styles.money, { color: c.text }]}>
      {amountLabel ? (currency ? currency + " " : "") + amountLabel : pendingLabel}
    </Text>
  );
}

export function DateTime({ iso, pendingLabel = "Fecha por confirmar" }: { iso?: string | null; pendingLabel?: string }) {
  const c = useColors();
  if (!iso) return <Text style={[styles.hint, { color: c.textMuted }]}>{pendingLabel}</Text>;
  const d = new Date(iso);
  const txt = Number.isNaN(d.getTime()) ? iso : d.toLocaleString("es-AR");
  return <Text style={[styles.hint, { color: c.textMuted }]}>{txt}</Text>;
}

export function Avatar({ name }: { name: string }) {
  const c = useColors();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("") || "3D";
  return (
    <View style={[styles.avatar, { backgroundColor: c.secondary, borderColor: c.border }]}>
      <Text style={[styles.label, { color: c.text, fontSize: 13 }]}>{initials}</Text>
    </View>
  );
}

export function Skeleton({ lines = 3 }: { lines?: number }) {
  const c = useColors();
  return (
    <View style={styles.stack} accessibilityLabel="Cargando">
      {Array.from({ length: lines }).map((_, idx) => (
        <View
          key={idx}
          style={{ height: 14, borderRadius: 6, backgroundColor: c.surfaceMuted, width: idx === lines - 1 ? "65%" : "100%" }}
        />
      ))}
    </View>
  );
}

export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {steps.map((s, idx) => {
        const active = idx + 1 === current;
        const done = idx + 1 < current;
        return (
          <Badge
            key={s}
            label={`${idx + 1}. ${s}`}
            tone={done ? "success" : active ? "info" : "neutral"}
          />
        );
      })}
    </View>
  );
}

export function Tabs({
  items,
  value,
  onValueChange,
}: {
  items: Array<{ value: string; label: string }>;
  value: string;
  onValueChange: (val: string) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {items.map((it) => (
        <Button
          key={it.value}
          label={it.label}
          variant={value === it.value ? "primary" : "secondary"}
          onPress={() => onValueChange(it.value)}
        />
      ))}
    </ScrollView>
  );
}

export function OrderTimeline({
  items,
}: {
  items: Array<{ id: string; estado_anterior?: string | null; estado_nuevo: string; motivo?: string | null; ocurrido_en: string }>;
}) {
  const c = useColors();
  if (items.length === 0) {
    return <Text style={[styles.hint, { color: c.textMuted }]}>Sin transiciones registradas.</Text>;
  }
  return (
    <View style={styles.stack}>
      {items.map((ev) => (
        <View key={ev.id} style={{ borderLeftWidth: 2, borderLeftColor: c.border, paddingLeft: 10 }}>
          <Text style={[styles.label, { color: c.text, fontSize: 13 }]}>
            {ev.estado_anterior ? `${ev.estado_anterior} → ${ev.estado_nuevo}` : ev.estado_nuevo}
          </Text>
          {ev.motivo && <Text style={[styles.hint, { color: c.textMuted }]}>{ev.motivo}</Text>}
          <DateTime iso={ev.ocurrido_en} />
        </View>
      ))}
    </View>
  );
}

export function RatingInput({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: number;
  onValueChange: (v: number) => void;
}) {
  const c = useColors();
  return (
    <View style={styles.stack}>
      <Text style={[styles.label, { color: c.text }]}>{label} ({value}/5)</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Button
            key={n}
            label={String(n)}
            variant={value === n ? "primary" : "secondary"}
            onPress={() => onValueChange(n)}
            style={{ paddingHorizontal: 14, minHeight: 38 }}
          />
        ))}
      </View>
    </View>
  );
}

export function PermissionGate({
  allowed,
  fallback,
  children,
}: {
  allowed: boolean;
  fallback: React.ReactNode;
  children: React.ReactNode;
}) {
  return <>{allowed ? children : fallback}</>;
}

export function ToastBanner({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  const c = useColors();
  return (
    <View style={[styles.toast, { backgroundColor: c.surface, borderColor: c.warning }]}>
      <Text style={[styles.hint, { color: c.text, flex: 1 }]}>{text}</Text>
      <Button label="OK" variant="secondary" onPress={onDismiss} style={{ minHeight: 32, paddingHorizontal: 12 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: tokens.size.control },
  button: {
    minHeight: tokens.size.control,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: tokens.radius.pill,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  label: { fontFamily: tokens.fonts.body, fontSize: tokens.fontSize.body, fontWeight: "700", lineHeight: 22 },
  body: { fontFamily: tokens.fonts.body, fontSize: tokens.fontSize.body, lineHeight: 24 },
  hint: { fontFamily: tokens.fonts.body, fontSize: tokens.fontSize.label, lineHeight: 20 },
  title: { fontFamily: tokens.fonts.display, fontSize: tokens.fontSize.title, fontWeight: "700", lineHeight: 28 },
  input: {
    minHeight: tokens.size.control,
    borderWidth: 1,
    borderRadius: tokens.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: tokens.fonts.body,
    fontSize: tokens.fontSize.body,
    lineHeight: 22,
  },
  card: { padding: 16, gap: 10, borderRadius: tokens.radius.lg, borderWidth: 1 },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  track: { height: 8, borderRadius: 999, overflow: "hidden" },
  bar: { height: 8, borderRadius: 999 },
  money: { fontFamily: tokens.fonts.display, fontSize: tokens.fontSize.title, fontWeight: "700", lineHeight: 30 },
  avatar: { width: 38, height: 38, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  toast: { flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: tokens.radius.md, borderWidth: 1 },
});
