// More tab — secondary destinations (Quotes, Photos, Documents, Support).
// Kept out of the primary bottom bar to preserve one-tap access to the four
// most-used sections while still surfacing everything within reach.
import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Image as ImageIcon, ShieldCheck, MessageCircle, HelpCircle, ArrowRight } from "lucide-react";

export const Route = createFileRoute("/portal/c/$token/more")({
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: MorePage,
});

const items = [
  { to: "/portal/c/$token/quotes",    icon: FileText,   label: "Quotes",    sub: "Review, accept or request changes" },
  { to: "/portal/c/$token/photos",    icon: ImageIcon,  label: "Photo log", sub: "Before / progress / after shots" },
  { to: "/portal/c/$token/documents", icon: ShieldCheck,label: "Documents", sub: "Certificates, warranties, reports" },
];

function MorePage() {
  const { token } = Route.useParams();
  return (
    <div className="space-y-4">
      <header>
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">More</p>
        <h1 className="text-xl font-semibold mt-0.5">Everything else</h1>
      </header>

      <section className="space-y-2">
        {items.map((i) => (
          <Link
            key={i.to}
            to={i.to as any}
            params={{ token } as any}
            className="glass-strong rounded-2xl p-4 flex items-center gap-3 active:scale-[0.99] transition-transform"
          >
            <span className="h-10 w-10 rounded-xl glass grid place-items-center text-[var(--primary)]">
              <i.icon className="h-5 w-5" />
            </span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{i.label}</p>
              <p className="text-xs text-muted-foreground truncate">{i.sub}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-muted-foreground" />
          </Link>
        ))}
      </section>

      <section className="glass rounded-2xl p-4">
        <p className="text-[10px] uppercase tracking-[0.22em] text-muted-foreground">Need us?</p>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button className="glass-strong rounded-xl px-3 py-3 flex items-center gap-2 text-sm font-medium">
            <MessageCircle className="h-4 w-4 text-[var(--primary)]" /> Message us
          </button>
          <button className="glass-strong rounded-xl px-3 py-3 flex items-center gap-2 text-sm font-medium">
            <HelpCircle className="h-4 w-4 text-[var(--primary)]" /> Get help
          </button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-3 leading-relaxed">
          Live chat and support requests are coming soon. In the meantime, reply to any email
          from us and we'll route it to the right person.
        </p>
      </section>
    </div>
  );
}
