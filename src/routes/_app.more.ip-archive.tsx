import { pageHead } from "@/lib/site";
import { createFileRoute } from "@tanstack/react-router";
import { IpArchiveDashboard } from "@/modules/ip-archive";

export const Route = createFileRoute("/_app/more/ip-archive")({
  head: () => pageHead("IP archive", "Archive of recorded intellectual-property items and their provenance."),
  component: IpArchivePage,
});

function IpArchivePage() {
  return <IpArchiveDashboard />;
}
