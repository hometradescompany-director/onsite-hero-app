import { NativeTabs } from "expo-router/native-tabs";

import { usePlatformTabsOptions } from "@/components/native/tabsOptions";
import { accent, accentTint, tabs } from "@/lib/tabs";

export default function TabsLayout() {
  const platform = usePlatformTabsOptions();
  return (
    <NativeTabs tintColor={accent} indicatorColor={accentTint} labelVisibilityMode="labeled" {...platform}>
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
