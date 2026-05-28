import { createFileRoute } from "@tanstack/react-router";
import { IpArchiveDashboard } from "@/modules/ip-archive";

export const Route = createFileRoute("/_app/more/ip-archive")({
  component: IpArchivePage,
});

function IpArchivePage() {
  return <IpArchiveDashboard />;
}
