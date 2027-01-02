import { useState } from "react";
import { Platform, ScrollView, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import {
  AetherLocalRuntime,
  OPERATIONS,
  parseObservation,
  type RuntimeObservation,
  type RuntimeOperation,
} from "@/lib/aether/local-runtime";

export default function RuntimeScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RuntimeObservation | null>(null);
  const [error, setError] = useState<string | null>(null);
  const available = Platform.OS === "android" && AetherLocalRuntime !== null;
  const ready = available && /^[0-9a-f]{64}$/.test(token) && !busy;

  async function observe(operation: RuntimeOperation) {
    if (!ready || !AetherLocalRuntime) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const response = await AetherLocalRuntime.observe(operation, token);
      if (!response.ok) {
        setError(response.reason === "runtime-unavailable" ? "Local runtime unavailable. Check the Termux or WSL connection." : "The observation was refused.");
      } else {
        setResult(parseObservation(response.body, operation));
      }
    } catch {
      setError("No valid local observation was returned.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-background"
      contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: clearance + 100, paddingHorizontal: 20, gap: 16 }}
    >
      <View className="gap-inline">
        <Text variant="title">Atlas runtime</Text>
        <Text className="text-muted-foreground">Aether · Node 26 · Hermes</Text>
        <Text variant="caption" className="text-muted-foreground">
          Connect a local Termux or WSL Node sidecar. This screen observes the runtime; it is not an embedded Node engine or a shell.
        </Text>
      </View>
      {available ? (
        <View className="gap-item rounded-card bg-card p-inset">
          <Text variant="subtitle">Local connection</Text>
          <Text className="text-muted-foreground">127.0.0.1:18787 · session only</Text>
          <TextInput
            accessibilityLabel="Aether session token"
            autoCapitalize="none"
            autoCorrect={false}
            secureTextEntry
            editable={!busy}
            value={token}
            maxLength={64}
            onChangeText={(value) => {
              setToken(value);
              setResult(null);
              setError(null);
            }}
            placeholder="Enter token from local Node terminal"
            className="rounded-card border border-border bg-background p-inset text-foreground"
          />
          {OPERATIONS.map((operation) => (
            <Button key={operation.id} disabled={!ready} onPress={() => void observe(operation.id)}>
              {operation.label}
            </Button>
          ))}
          <Button disabled={busy || token.length === 0} onPress={() => { setToken(""); setResult(null); setError(null); }}>
            Disconnect
          </Button>
          {busy ? <Text>Reading local observation…</Text> : null}
        </View>
      ) : <Text>No native runtime bridge in this install. No observations are simulated.</Text>}
      {error ? <Text className="text-destructive">{error}</Text> : null}
      {result ? (
        <View className="gap-item rounded-card bg-card p-inset">
          <Text variant="subtitle">{result.status === "observed" ? "Observed" : "Unavailable"}</Text>
          {result.operation === "runtime" && result.status === "observed" ? (
            <Text>{typeof result.payload.node === "string" && /^26\.\d+\.\d+$/.test(result.payload.node) ? "Node 26 version observed" : "Node 26 commissioning gate not satisfied"}</Text>
          ) : null}
          <Text variant="caption" className="text-muted-foreground">{result.observedAt}</Text>
          <Text selectable>{JSON.stringify(result.payload, null, 2)}</Text>
          <Text variant="caption" className="text-muted-foreground">Local receipt</Text>
          <Text selectable>{result.receipt}</Text>
        </View>
      ) : null}
      <Text variant="caption" className="text-muted-foreground">
        Only fixed read-only observations are available. No cloud login, arbitrary commands or Atlas spine writes.
      </Text>
    </ScrollView>
  );
}
