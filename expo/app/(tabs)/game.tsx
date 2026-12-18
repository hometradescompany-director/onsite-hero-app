import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import {
  apply, capacity, carried, ENCOUNTERS, GOODS, HALLS, netWorth, newGame, priceOf, replay, stateHash,
  TECHNIQUES, TERM_DAYS, type GameCommand, type GameState,
} from "@/lib/yang/game";

const SAVE_KEY = "yang.save.v1";
const LOTS = [
  { label: "1", size: 1 },
  { label: "5", size: 5 },
  { label: "All", size: Number.MAX_SAFE_INTEGER },
] as const;

interface Save {
  seed: number;
  commands: GameCommand[];
}

function freshSeed(): number {
  // The only place a clock touches the game: choosing which world to start. Everything after is fixed by the seed.
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function coin(amount: number): string {
  return amount.toLocaleString("en-US");
}

export default function GameScreen() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const [state, setState] = useState<GameState>(() => newGame(freshSeed()));
  const [lot, setLot] = useState(0);
  const [saveProblem, setSaveProblem] = useState(false);
  const commands = useRef<GameCommand[]>([]);
  const touched = useRef(false);

  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(SAVE_KEY)
      .then((raw) => {
        if (!live || !raw || touched.current) return;
        const save = JSON.parse(raw) as Save;
        if (!Number.isInteger(save.seed) || !Array.isArray(save.commands)) return;
        const restored = replay(save.seed, save.commands);
        commands.current = save.commands;
        setState(restored.state);
      })
      .catch(() => setSaveProblem(true));
    return () => {
      live = false;
    };
  }, []);

  const persist = useCallback((seed: number) => {
    const save: Save = { seed, commands: commands.current };
    AsyncStorage.setItem(SAVE_KEY, JSON.stringify(save))
      .then(() => setSaveProblem(false))
      .catch(() => setSaveProblem(true));
  }, []);

  const act = useCallback(
    (command: GameCommand) => {
      const outcome = apply(state, command);
      if (!outcome.ok) return;
      touched.current = true;
      tick();
      commands.current = [...commands.current, command];
      setState(outcome.state);
      persist(outcome.state.seed);
    },
    [state, persist],
  );

  const restart = useCallback(() => {
    touched.current = true;
    commands.current = [];
    const next = newGame(freshSeed());
    setState(next);
    persist(next.seed);
  }, [persist]);

  const size = LOTS[lot]?.size ?? 1;
  const free = capacity(state) - carried(state);
  const encounter = state.pending === null ? null : ENCOUNTERS[state.pending];
  const trading = !state.ended && !encounter;
  const hall = HALLS[state.hall];

  const header = (
    <View className="gap-group">
      <View className="gap-inline">
        <Text variant="caption" className="text-muted-foreground">
          {state.ended ? "Term complete" : `Day ${state.day} of ${TERM_DAYS}`}
        </Text>
        <Text variant="title">{hall ? `${hall.name} Hall` : "On the road"}</Text>
        <Text className="text-muted-foreground">{hall?.study}</Text>
      </View>

      <View className="gap-stack">
        <View className="flex-row items-baseline gap-stack">
          <Text
            className="text-primary"
            style={{ fontSize: 56, lineHeight: 66, fontWeight: "700", fontVariant: ["tabular-nums"] }}
          >
            {coin(state.coin)}
          </Text>
          <Text variant="subtitle" className="text-muted-foreground">
            coin
          </Text>
        </View>
        <Text className="text-muted-foreground">{state.note}</Text>
      </View>

      <View className="rounded-card bg-card px-inset">
        {[
          ["Owed to the Bursar", coin(state.debt)],
          ["Satchel", `${carried(state)} of ${capacity(state)}`],
          ["Techniques", state.techniques.length === 0 ? "None yet" : state.techniques.map((t) => TECHNIQUES[t]).join(", ")],
        ].map(([label, value], i) => (
          <View
            key={label}
            className={i === 0 ? "min-h-[44px] flex-row items-center gap-item py-stack" : "min-h-[44px] flex-row items-center gap-item border-t-hairline border-border py-stack"}
          >
            <Text className="text-muted-foreground">{label}</Text>
            <Text className="flex-1 text-right" style={{ fontVariant: ["tabular-nums"] }}>
              {value}
            </Text>
          </View>
        ))}
      </View>

      {encounter ? (
        <View className="gap-item">
          <Text variant="subtitle">{encounter.text}</Text>
          <Button className="min-h-[52px]" onPress={() => act({ type: "choose", option: 0 })}>
            {encounter.options[0]}
          </Button>
          <Button variant="tinted" className="min-h-[52px]" onPress={() => act({ type: "choose", option: 1 })}>
            {encounter.options[1]}
          </Button>
        </View>
      ) : null}

      {state.ended ? (
        <View className="gap-item">
          <Text variant="subtitle">
            {netWorth(state) >= 0
              ? `You finish the term ${coin(netWorth(state))} coin clear of the Bursar.`
              : `You finish the term still owing ${coin(-netWorth(state))} coin.`}
          </Text>
          <Button className="min-h-[52px]" onPress={restart}>
            Start a new term
          </Button>
        </View>
      ) : null}

      {trading ? (
        <View className="gap-item">
          <Text variant="subtitle">Market</Text>
          <View className="flex-row items-center gap-stack">
            <Text className="flex-1 text-muted-foreground">Trade at a time</Text>
            {LOTS.map((option, i) => (
              <Pressable
                key={option.label}
                accessibilityRole="button"
                accessibilityState={{ selected: i === lot }}
                accessibilityLabel={`Trade ${option.label} at a time`}
                onPress={() => setLot(i)}
                className={
                  i === lot
                    ? "min-h-[44px] min-w-[52px] items-center justify-center rounded-control bg-primary px-3"
                    : "min-h-[44px] min-w-[52px] items-center justify-center rounded-control bg-secondary px-3 active:bg-muted"
                }
              >
                <Text className={i === lot ? "font-semibold text-primary-foreground" : "text-foreground"}>{option.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );

  const footer = (
    <View className="gap-group pt-group">
      {trading ? (
        <View className="gap-item">
          <Text variant="subtitle">Travel</Text>
          <Text variant="caption" className="text-muted-foreground">
            Each journey takes a day, and the debt grows by 4 in every 100.
          </Text>
          <View className="flex-row flex-wrap gap-stack">
            {HALLS.map((place, to) =>
              to === state.hall ? null : (
                <Button key={place.name} variant="tinted" onPress={() => act({ type: "travel", to })}>
                  {place.name}
                </Button>
              ),
            )}
          </View>
        </View>
      ) : null}

      {trading && state.debt > 0 && state.coin > 0 ? (
        <Button variant="tinted" onPress={() => act({ type: "repay", amount: Math.min(state.coin, state.debt) })}>
          {`Repay ${coin(Math.min(state.coin, state.debt))} to the Bursar`}
        </Button>
      ) : null}

      <View className="gap-stack">
        <Text variant="caption" className="text-muted-foreground">
          This is a story. Nothing in it comes from the phone's sensors, and no reading can change it.
        </Text>
        <Text variant="caption" className="text-muted-foreground" selectable>
          {`World ${state.seed} · move ${commands.current.length} · check ${stateHash(state)}`}
        </Text>
        {saveProblem ? (
          <Text variant="caption" className="text-destructive">
            This term could not be saved on the phone. It will be lost if the app closes.
          </Text>
        ) : null}
        {!state.ended ? (
          <Button variant="ghost" onPress={restart}>
            Abandon this term and start again
          </Button>
        ) : null}
      </View>
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      <FlatList
        data={trading ? GOODS.map((good, index) => ({ ...good, index })) : []}
        keyExtractor={(good) => good.name}
        ListHeaderComponent={header}
        ListFooterComponent={footer}
        contentContainerStyle={{
          ...readable,
          paddingTop: insets.top + 20,
          paddingBottom: clearance + 32,
          paddingHorizontal: 20,
          gap: 12,
        }}
        renderItem={({ item }) => {
          const price = priceOf(state, item.index);
          const held = state.satchel[item.index] ?? 0;
          const buy = Math.min(size, free, Math.floor(state.coin / price));
          const sell = Math.min(size, held);
          return (
            <View className="gap-item rounded-card bg-card p-inset">
              <View className="flex-row items-baseline gap-item">
                <Text className="flex-1 font-semibold">{item.name}</Text>
                <Text style={{ fontVariant: ["tabular-nums"] }}>{coin(price)}</Text>
              </View>
              <View className="flex-row items-center gap-stack">
                <Text variant="caption" className="flex-1 text-muted-foreground">
                  {held === 0 ? "None carried" : `Carrying ${held}`}
                </Text>
                <Button
                  variant="tinted"
                  disabled={sell === 0}
                  className={sell === 0 ? "min-w-[88px] opacity-40" : "min-w-[88px]"}
                  onPress={() => act({ type: "sell", good: item.index, quantity: sell })}
                >
                  {sell > 1 ? `Sell ${sell}` : "Sell"}
                </Button>
                <Button
                  disabled={buy === 0}
                  className={buy === 0 ? "min-w-[88px] opacity-40" : "min-w-[88px]"}
                  onPress={() => act({ type: "buy", good: item.index, quantity: buy })}
                >
                  {buy > 1 ? `Buy ${buy}` : "Buy"}
                </Button>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}
