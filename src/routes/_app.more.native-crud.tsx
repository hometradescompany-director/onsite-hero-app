import { createFileRoute } from "@tanstack/react-router";
import { NativeWorkspace } from "@/modules/native-crud/Workspace";

export const Route = createFileRoute("/_app/more/native-crud")({
  head: () => ({
    meta: [
      { title: "Native CRUD — Atlas conversational workspace" },
      {
        name: "description",
        content:
          "Internal Atlas conversational workspace over existing companion chat. Incubation only; no execution authority.",
      },
      { property: "og:title", content: "Native CRUD — Atlas" },
      {
        property: "og:description",
        content: "Authenticated companion conversations with explicit capability boundaries.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: NativeCrudPage,
});

function NativeCrudPage() {
  return <NativeWorkspace />;
}
