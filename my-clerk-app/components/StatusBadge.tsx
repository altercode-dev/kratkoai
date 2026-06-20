import type { TicketStatus, TicketPriority } from "@/lib/types";

const STATUS_STYLES: Record<TicketStatus, string> = {
  new: "bg-blue-100 text-blue-700",
  processing: "bg-yellow-100 text-yellow-700",
  resolved: "bg-green-100 text-green-700",
  closed: "bg-zinc-100 text-zinc-500",
  escalated: "bg-red-100 text-red-700",
};

const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "Новый",
  processing: "В работе",
  resolved: "Решён",
  closed: "Закрыт",
  escalated: "Эскалирован",
};

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  P1: "bg-red-500 text-white",
  P2: "bg-orange-400 text-white",
  P3: "bg-zinc-200 text-zinc-600",
};

export function StatusBadge({ status }: { status: TicketStatus }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: TicketPriority }) {
  return (
    <span className={`inline-flex items-center rounded px-1.5 py-0.5 text-xs font-bold ${PRIORITY_STYLES[priority]}`}>
      {priority}
    </span>
  );
}
