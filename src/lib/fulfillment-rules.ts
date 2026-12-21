export const steps = {
  confirm: ["unfulfilled", "confirmed"],
  process: ["confirmed", "processing"],
  pack: ["processing", "packed"],
  ship: ["packed", "shipped"],
  deliver: ["shipped", "delivered"],
} as const;

export const labels = {
  confirm: "Confirm order", process: "Start processing", pack: "Mark packed",
  ship: "Record dispatch now", deliver: "Confirm delivery now",
  cancel: "Cancel and restore stock", collect: "Confirm COD collected",
  request_return: "Log return request", request_exchange: "Log exchange request",
  approve: "Approve for inspection", reject: "Decline request",
  restock: "Inspected and sellable", quarantine: "Inspected and withheld from sale",
  note: "Add internal note",
};
export type Action = keyof typeof labels;
type Entry = { action: string; variantId: string | null };
export function available(status: string, codDue: boolean, paid: boolean, events: Entry[], variant?: string): Action[] {
  if (variant) {
    if (!paid || status !== "delivered") return [];
    const last = events.find(e => e.variantId === variant);
    if (!last) return ["request_return", "request_exchange"];
    if (last.action.startsWith("request_")) return ["approve", "reject"];
    return last.action === "approve" ? ["restock", "quarantine"] : [];
  }
  const choices: Action[] = ["note"];
  for (const action of Object.keys(steps) as (keyof typeof steps)[]) {
    if (steps[action][0] === status) choices.push(action);
  }
  if (["unfulfilled", "confirmed", "processing", "packed"].includes(status)) choices.push("cancel");
  if (status === "delivered" && codDue) choices.push("collect");
  return choices;
}

// Only the settings manager can supply a prefix. No queries, credentials, ports or IP literals.
export function trackingPrefix(base: string) {
  if (!/^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,63}\/(?:[a-zA-Z0-9_-]+\/)*$/.test(base)) return false;
  return !/\.(local|localhost|internal|home|lan)\//.test(base);
}
