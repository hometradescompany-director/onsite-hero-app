// Historical alias route.
//
// "Companions" was the published name of this surface until 2026-08-29. The
// successor is /atlas/holons. The path is preserved rather than removed so
// bookmarks, historical plans and dated evidence still resolve.
import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/atlas/companions")({
  beforeLoad: () => {
    throw redirect({ to: "/atlas/holons" });
  },
});
