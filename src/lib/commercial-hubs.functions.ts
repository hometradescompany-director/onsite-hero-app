import { createServerFn } from "@tanstack/react-start";

// Intentionally public offer catalogue. No private template data, DB or provider calls.
export const listCommercialHubOffers = createServerFn({ method: "GET" }).handler(async () => {
  const { listCommercialHubOffers } =
    await import("../modules/holons/commercial-provisioner.server");
  return listCommercialHubOffers();
});
