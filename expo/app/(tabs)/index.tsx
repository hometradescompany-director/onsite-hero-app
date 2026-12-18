import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, FlatList, PermissionsAndroid, Platform, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { fieldContext, magnitude, slice0Gate, timingReport, type GateLine, type TimingReport } from "@/lib/aether/sample-stats";
import { AetherSensors, SENSOR_TYPE, type SensorDescriptor } from "@/modules/aether-sensors";

const REQUESTED_HZ = 50;
const WINDOW = 512;

const GATE_LABEL: Record<GateLine["id"], string> = {
  sensors: "This phone's sensors are listed",
  timestamps: "Hardware timestamps only ever move forward",
  notice: "A notification stays visible while recording",
  background: "Recording continues with the app off screen",
};

const CONTEXT_LABEL = {
  typical_ambient: "Within Earth's usual range",
  weak_or_shielded: "Weaker than Earth's usual range",
  strong_interference: "Strong interference near the phone",
} as const;

const ACCURACY_LABEL = ["Unreliable", "Low", "Medium", "High"];

function fixed(value: number | null, digits: number, unit: string): string {
  return value === null ? "Not measured yet" : `${value.toFixed(digits)} ${unit}`;
}

async function allowNotifications(): Promise<boolean> {
  if (Platform.OS !== "android" || Number(Platform.Version) < 33) return true;
  const result = await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS");
  return result === PermissionsAndroid.RESULTS.GRANTED;
}

export default function NodeScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const available = AetherSensors !== null;

  const sensors = useMemo<SensorDescriptor[]>(() => AetherSensors?.listSensors() ?? [], []);
  const device = useMemo(() => AetherSensors?.device() ?? null, []);

  const [running, setRunning] = useState(false);
  const [field, setField] = useState<number | null>(null);
  const [report, setReport] = useState<TimingReport>(() => timingReport([]));
  const [accuracy, setAccuracy] = useState<number | null>(null);
  const [nativeCount, setNativeCount] = useState(0);
  const [nonMonotonic, setNonMonotonic] = useState(0);
  const [noticeShown, setNoticeShown] = useState(false);
  const [collectedWhileHidden, setCollectedWhileHidden] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);

  const timestamps = useRef<number[]>([]);
  const countWhenHidden = useRef<number | null>(null);

  useEffect(() => {
    if (!AetherSensors) return;
    const samples = AetherSensors.addListener("onSamples", (batch) => {
      const t = timestamps.current.concat(batch.t);
      timestamps.current = t.length > WINDOW ? t.slice(t.length - WINDOW) : t;
      setReport(timingReport(timestamps.current));
      const last = batch.v.length - batch.width;
      if (last >= 0) setField(magnitude(batch.v[last] ?? NaN, batch.v[last + 1] ?? NaN, batch.v[last + 2] ?? NaN));
      const s = AetherSensors?.stats();
      if (s) {
        setNativeCount(s.nativeCount);
        setNonMonotonic(s.nonMonotonic);
      }
    });
    const acc = AetherSensors.addListener("onAccuracy", (e) => setAccuracy(e.accuracy));
    const state = AppState.addEventListener("change", (next) => {
      const s = AetherSensors?.stats();
      if (!s) return;
      if (next === "active") {
        if (countWhenHidden.current !== null) {
          const gained = s.nativeCount - countWhenHidden.current;
          if (gained > 0) setCollectedWhileHidden((prev) => Math.max(prev, gained));
          countWhenHidden.current = null;
        }
        setNativeCount(s.nativeCount);
        setNonMonotonic(s.nonMonotonic);
      } else if (countWhenHidden.current === null) {
        countWhenHidden.current = s.nativeCount;
      }
    });
    return () => {
      samples.remove();
      acc.remove();
      state.remove();
    };
  }, []);

  const start = useCallback(async () => {
    if (!AetherSensors) return;
    setProblem(null);
    const allowed = await allowNotifications();
    if (!allowed) {
      // No notification means no background session; the reading still runs while the screen is on.
      setNoticeShown(false);
      setProblem("Notifications are off, so recording only runs while this screen is open.");
    } else {
      const notice = AetherSensors.startSessionNotice();
      setNoticeShown(notice.ok);
      if (!notice.ok) setProblem("The recording notification could not be shown on this phone.");
    }
    timestamps.current = [];
    setCollectedWhileHidden(0);
    const started = AetherSensors.start(SENSOR_TYPE.magneticField, Math.round(1_000_000 / REQUESTED_HZ));
    if (!started.ok) {
      AetherSensors.stopSessionNotice();
      setNoticeShown(false);
      setProblem(
        started.reason === "sensor_absent"
          ? "This phone has no magnetic field sensor."
          : "The magnetic field sensor could not be started.",
      );
      return;
    }
    setRunning(true);
  }, []);

  const stop = useCallback(() => {
    AetherSensors?.stop();
    AetherSensors?.stopSessionNotice();
    setRunning(false);
  }, []);

  const gate = slice0Gate({
    sensorsListed: sensors.length,
    achievedHz: report.achievedHz,
    nonMonotonic,
    noticeShown,
    collectedWhileHidden,
  });
  const passed = gate.filter((line) => line.passed).length;

  const header = (
    <View className="gap-group">
      <View className="gap-inline">
        <Text variant="caption" className="text-muted-foreground">
          {device ? `${device.manufacturer} ${device.model} · Android ${device.androidRelease}` : "Aether node"}
        </Text>
        <Text variant="title">Magnetic field at this phone</Text>
      </View>

      {available ? (
        <View className="gap-stack">
          <View className="flex-row items-baseline gap-stack">
            <Text
              className="text-primary"
              style={{ fontSize: 72, lineHeight: 84, fontWeight: "700", fontVariant: ["tabular-nums"] }}
            >
              {field === null ? "—" : field.toFixed(1)}
            </Text>
            <Text variant="subtitle" className="text-muted-foreground">
              µT
            </Text>
          </View>
          <Text className="text-muted-foreground">
            {field === null
              ? "Start recording to read the sensor."
              : `${CONTEXT_LABEL[fieldContext(field)]}. Measured by this phone's own sensor.`}
          </Text>
          <Text variant="caption" className="text-muted-foreground">
            This is the field around the phone: Earth, nearby metal and electronics. It is not a reading of a body or a brain.
          </Text>
        </View>
      ) : (
        <View className="gap-stack rounded-card bg-card p-inset">
          <Text variant="subtitle">
            {Platform.OS === "android" ? "This install has no sensor reader yet" : "No sensor hardware in this view"}
          </Text>
          <Text className="text-muted-foreground">
            {Platform.OS === "android"
              ? "This copy of the app was made before the sensor reader was added. It needs a fresh Android install. Nothing is simulated, so the checks below stay open."
              : "Readings only appear in the Android app installed on a phone. Nothing is simulated here, so the checks below stay open."}
          </Text>
        </View>
      )}

      <View className="gap-item">
        <Text variant="subtitle">{`Slice 0 check · ${passed} of ${gate.length}`}</Text>
        <View className="rounded-card bg-card px-inset">
          {gate.map((line, i) => (
            <View
              key={line.id}
              className={i === 0 ? "min-h-[52px] flex-row items-center gap-item" : "min-h-[52px] flex-row items-center gap-item border-t-hairline border-border"}
            >
              <Text className="flex-1">{GATE_LABEL[line.id]}</Text>
              <Text className={line.passed ? "font-semibold text-primary" : "text-muted-foreground"}>
                {line.passed ? "Passed" : "Open"}
              </Text>
            </View>
          ))}
        </View>
        {available ? (
          <Text variant="caption" className="text-muted-foreground">
            For the last line: start recording, turn the screen off for a minute, then come back.
          </Text>
        ) : null}
      </View>

      {available ? (
        <View className="gap-item">
          <Text variant="subtitle">Stream quality</Text>
          <View className="rounded-card bg-card px-inset">
            {[
              ["Requested rate", `${REQUESTED_HZ} Hz`],
              ["Achieved rate", fixed(report.achievedHz, 1, "Hz")],
              ["Timing jitter", fixed(report.jitterMs, 2, "ms")],
              ["Longest gap", fixed(report.maxGapMs, 1, "ms")],
              ["Samples collected", String(nativeCount)],
              ["Collected off screen", String(collectedWhileHidden)],
              ["Sensor accuracy", accuracy === null ? "Not reported yet" : (ACCURACY_LABEL[accuracy] ?? "Unknown")],
            ].map(([label, value], i) => (
              <View
                key={label}
                className={i === 0 ? "min-h-[44px] flex-row items-center gap-item" : "min-h-[44px] flex-row items-center gap-item border-t-hairline border-border"}
              >
                <Text className="flex-1 text-muted-foreground">{label}</Text>
                <Text style={{ fontVariant: ["tabular-nums"] }}>{value}</Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {available ? <Text variant="subtitle">{`Sensors on this phone · ${sensors.length}`}</Text> : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={sensors}
        keyExtractor={(s, i) => `${s.type}:${s.name}:${i}`}
        ListHeaderComponent={header}
        contentContainerStyle={{
          paddingTop: insets.top + 20,
          paddingBottom: clearance + 120,
          paddingHorizontal: 20,
          gap: 12,
        }}
        renderItem={({ item }) => (
          <View className="gap-inline rounded-card bg-card p-inset">
            <Text className="font-semibold">{item.name}</Text>
            <Text variant="caption" className="text-muted-foreground">
              {`${item.vendor} · ${item.stringType || `type ${item.type}`}`}
            </Text>
            <Text variant="caption" className="text-muted-foreground">
              {`Range ${item.maximumRange.toPrecision(4)} · Step ${item.resolution.toPrecision(3)} · ` +
                (item.minDelayUs > 0 ? `up to ${Math.round(1_000_000 / item.minDelayUs)} Hz` : "reports on change")}
            </Text>
          </View>
        )}
      />

      {available ? (
        <View
          className="absolute left-0 right-0 bottom-0 gap-stack bg-background px-margin pt-item"
          style={{ paddingBottom: clearance + 12 }}
        >
          {problem ? (
            <Text variant="caption" className="text-destructive">
              {problem}
            </Text>
          ) : null}
          <Button className="min-h-[52px]" onPress={running ? stop : start}>
            {running ? "Stop recording" : "Start recording"}
          </Button>
        </View>
      ) : null}
    </View>
  );
}
