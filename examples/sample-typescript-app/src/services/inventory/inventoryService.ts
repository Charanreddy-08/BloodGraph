import { InventoryRepository } from "../../database/repository";
import type { LineItem } from "../orders/orderService";

const stock = new InventoryRepository();

export async function reserveStock(items: LineItem[]): Promise<void> {
  for (const item of items) {
    await stock.decrement(item.sku, item.quantity);
  }
}

export async function releaseStock(items: LineItem[]): Promise<void> {
  for (const item of items) {
    await stock.increment(item.sku, item.quantity);
  }
}
