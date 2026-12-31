"use client";
// The left rail, shared by every screen in the product.
//
// There used to be two of these: a rail on the overview and a bar across the
// top of the queue, which made one product look like two. This is the one
// rail, so wherever you are, the places you can go are in the same spot.
import Link from "next/link";
import { Hexagon, Inbox, LayoutGrid, FileText, ScrollText } from "lucide-react";

export const PLACES = [
  { id: "overview", name: "Overview", icon: LayoutGrid, href: "/dashboard" },
  { id: "inbox", name: "Inbox", icon: Inbox, href: "/dashboard" },
  { id: "queue", name: "Queue", icon: FileText, href: "/queue/check" },
  { id: "records", name: "Records", icon: ScrollText, href: "/records" },
];

export default function Rail({ active }) {
  return (
    <aside className="console-side">
      <Link href="/" className="console-mark"><Hexagon size={16} strokeWidth={1.5} />Tarnfield</Link>
      <nav aria-label="Main">
        {PLACES.map((p) => {
          const Icon = p.icon;
          return (
            <Link key={p.id} href={p.href} className={p.id === active ? "on" : ""} aria-current={p.id === active ? "page" : undefined}>
              <Icon size={16} strokeWidth={1.5} />{p.name}
            </Link>
          );
        })}
      </nav>
      <div className="console-side-foot">
        <Link href="/connect" className="small muted">Connected mailbox</Link>
      </div>
    </aside>
  );
}
