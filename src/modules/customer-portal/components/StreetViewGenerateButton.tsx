// Staff action: store the street photo the customer portal shows for this
// property. Nothing is requested until the button is pressed.
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { generatePropertyStreetViewHero } from "@/modules/customer-portal/lib/street-view.functions";

const MESSAGES: Record<string, string> = {
  stored: "Street photo stored for the customer portal.",
  already_stored: "A street photo is already stored for this address.",
  not_staff: "Only staff can store a street photo.",
  property_not_found: "You don't have access to this property.",
  no_imagery: "No street photo exists for this address.",
  invalid_address: "The address is too incomplete to look up.",
  not_stored: "The photo was found but could not be stored.",
  unavailable: "A street photo isn't available. A lookup is allowed once per address.",
};

export function StreetViewGenerateButton({ propertyId }: { propertyId: string }) {
  const generate = useServerFn(generatePropertyStreetViewHero);
  const run = useMutation({
    mutationFn: () => generate({ data: { propertyId, size: "hero" } }),
    onSuccess: (result) => {
      const key = "reason" in result ? result.reason : result.status;
      const message = MESSAGES[key] ?? MESSAGES["unavailable"]!;
      if (result.status === "stored" || result.status === "already_stored") toast.success(message);
      else toast.error(message);
    },
    onError: () => toast.error("The street photo could not be stored."),
  });
  return (
    <Button type="button" variant="outline" size="sm" disabled={run.isPending} onClick={() => run.mutate()}>
      <Camera className="h-4 w-4" />
      {run.isPending ? "Storing…" : "Store portal street photo"}
    </Button>
  );
}
