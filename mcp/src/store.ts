import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";

import type { AuditEvent, Order } from "./types.js";

export class Store {
  private readonly ordersPath: string;
  private readonly auditPath: string;
  private readonly orders = new Map<string, Order>();
  private readonly audit: AuditEvent[] = [];

  constructor(private readonly dataDir: string) {
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    this.ordersPath = join(dataDir, "orders.json");
    this.auditPath = join(dataDir, "audit.jsonl");
    this.load();
  }

  private load(): void {
    if (existsSync(this.ordersPath)) {
      const parsed = JSON.parse(readFileSync(this.ordersPath, "utf8")) as {
        orders?: Record<string, Order>;
      };
      for (const [id, order] of Object.entries(parsed.orders ?? {})) {
        this.orders.set(id, order);
      }
    }
    if (existsSync(this.auditPath)) {
      for (const line of readFileSync(this.auditPath, "utf8").split("\n")) {
        if (line.trim() === "") continue;
        try {
          this.audit.push(JSON.parse(line) as AuditEvent);
        } catch {
          // Ignore a truncated final line after a crash.
        }
      }
    }
  }

  createOrder(order: Order): Order {
    this.orders.set(order.order_id, order);
    this.persistOrders();
    return order;
  }

  getOrder(orderId: string): Order | undefined {
    return this.orders.get(orderId);
  }

  updateOrder(orderId: string, patch: Partial<Order>): Order {
    const current = this.orders.get(orderId);
    if (current === undefined) throw new Error(`Unknown order ${orderId}`);
    const updated = { ...current, ...patch };
    this.orders.set(orderId, updated);
    this.persistOrders();
    return updated;
  }

  appendAudit(event: AuditEvent): void {
    this.audit.push(event);
    appendFileSync(this.auditPath, `${JSON.stringify(event)}\n`, { mode: 0o600 });
  }

  findAudit(filter: { audit_id?: string; order_id?: string; request_id?: string }): AuditEvent[] {
    return this.audit.filter((event) => {
      if (filter.audit_id !== undefined && event.audit_id !== filter.audit_id) return false;
      if (filter.order_id !== undefined && event.subject.order_id !== filter.order_id) return false;
      if (filter.request_id !== undefined && event.subject.request_id !== filter.request_id) {
        return false;
      }
      return true;
    });
  }

  private persistOrders(): void {
    const body = JSON.stringify({ orders: Object.fromEntries(this.orders) }, null, 2);
    const temp = `${this.ordersPath}.tmp`;
    writeFileSync(temp, `${body}\n`, { mode: 0o600 });
    renameSync(temp, this.ordersPath);
  }
}
