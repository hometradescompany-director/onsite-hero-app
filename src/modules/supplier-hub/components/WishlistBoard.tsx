import { useState } from "react";
import { Plus, Briefcase, Building2 } from "lucide-react";
import { MOCK_WISHLISTS, MOCK_SUPPLIERS } from "..";
import type {
  WishlistItem,
  WishlistItemStatus,
  WishlistList,
  WishlistUrgency,
} from "../types";

const STATUS_FLOW: WishlistItemStatus[] = [
  "Draft",
  "Quoted",
  "Ordered",
  "Collected",
  "Delivered",
  "Installed",
];

const statusTone: Record<WishlistItemStatus, string> = {
  Draft: "bg-muted text-muted-foreground border-border",
  Quoted: "bg-info/15 text-info border-info/30",
  Ordered: "bg-primary/15 text-primary border-primary/30",
  Collected: "bg-warning/15 text-warning border-warning/30",
  Delivered: "bg-success/15 text-success border-success/30",
  Installed: "bg-success/25 text-success border-success/40",
};

const urgencyTone: Record<WishlistUrgency, string> = {
  Low: "text-muted-foreground",
  Standard: "text-foreground",
  High: "text-warning",
  Urgent: "text-destructive",
};

export function WishlistBoard() {
  const [lists, setLists] = useState<WishlistList[]>(MOCK_WISHLISTS);
  const [openId, setOpenId] = useState<string | null>(lists[0]?.id ?? null);

  const cycleStatus = (listId: string, itemId: string) => {
    setLists((prev) =>
      prev.map((l) =>
        l.id !== listId
          ? l
          : {
              ...l,
              items: l.items.map((i) =>
                i.id !== itemId
                  ? i
                  : {
                      ...i,
                      status:
                        STATUS_FLOW[
                          (STATUS_FLOW.indexOf(i.status) + 1) % STATUS_FLOW.length
                        ],
                    },
              ),
            },
      ),
    );
  };

  const supplierName = (id?: string) =>
    id ? MOCK_SUPPLIERS.find((s) => s.id === id)?.name : undefined;

  return (
    <div className="space-y-3">
      <button className="w-full h-11 rounded-xl border border-dashed border-border text-sm font-medium flex items-center justify-center gap-2 text-muted-foreground">
        <Plus className="h-4 w-4" /> New material list
      </button>

      {lists.map((list) => {
        const open = openId === list.id;
        const total = list.items.reduce(
          (sum, i) => sum + (i.estimatedUnitPrice ?? 0) * i.quantity,
          0,
        );
        return (
          <article
            key={list.id}
            className="rounded-2xl border border-border bg-card shadow-card overflow-hidden"
          >
            <button
              onClick={() => setOpenId(open ? null : list.id)}
              className="w-full p-3 flex items-start gap-3 text-left"
            >
              <div className="grid place-items-center h-10 w-10 rounded-xl bg-primary/10 text-primary text-[11px] font-bold">
                {list.trade.slice(0, 3).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold truncate">{list.title}</p>
                <p className="text-[11px] text-muted-foreground flex flex-wrap items-center gap-x-2">
                  {list.jobTitle && (
                    <span className="inline-flex items-center gap-1">
                      <Briefcase className="h-3 w-3" /> {list.jobTitle}
                    </span>
                  )}
                  {supplierName(list.supplierId) && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="h-3 w-3" /> {supplierName(list.supplierId)}
                    </span>
                  )}
                  <span>· {list.items.length} items</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-mono font-semibold">${total.toFixed(0)}</p>
                <p className="text-[10px] text-muted-foreground">{list.trade}</p>
              </div>
            </button>

            {open && (
              <div className="border-t border-border divide-y divide-border">
                {list.items.map((i) => (
                  <WishlistItemRow
                    key={i.id}
                    item={i}
                    onCycle={() => cycleStatus(list.id, i.id)}
                    supplierName={supplierName(i.supplierId)}
                  />
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function WishlistItemRow({
  item,
  onCycle,
  supplierName,
}: {
  item: WishlistItem;
  onCycle: () => void;
  supplierName?: string;
}) {
  return (
    <div className="p-3 flex items-center gap-3">
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{item.name}</p>
        <p className="text-[11px] text-muted-foreground truncate">
          {item.quantity}
          {item.unit ? ` ${item.unit}` : ""}
          {item.estimatedUnitPrice
            ? ` · ~$${(item.estimatedUnitPrice * item.quantity).toFixed(0)}`
            : ""}
          {supplierName ? ` · ${supplierName}` : ""}
        </p>
      </div>
      <span className={`text-[10px] font-medium ${urgencyTone[item.urgency]}`}>
        {item.urgency}
      </span>
      <button
        onClick={onCycle}
        className={`text-[10px] px-2 py-1 rounded-full border ${statusTone[item.status]}`}
      >
        {item.status}
      </button>
    </div>
  );
}
