import { OrderRepository } from "@db";
import { chargeCard } from "../payments/paymentService";
import { reserveStock, releaseStock } from "../inventory/inventoryService";
import { Money } from "@shared/money";
import { logger } from "@shared/logger";

export type OrderStatus = "pending" | "paid" | "refunded";

export interface LineItem {
  sku: string;
  quantity: number;
}

const orders = new OrderRepository();

export async function processOrder(userId: string, items: LineItem[], total: Money) {
  await reserveStock(items);
  try {
    const receipt = await chargeCard(userId, total);
    const order = await orders.insert({ userId, items, total: total.cents, status: "paid", receipt });
    logger.info("order processed");
    return order;
  } catch (e) {
    await releaseStock(items);
    throw e;
  }
}

export async function markRefunded(orderId: string): Promise<OrderStatus> {
  await orders.update(orderId, { status: "refunded" });
  return "refunded";
}
