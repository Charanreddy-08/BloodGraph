import type { Request, Response } from "express";
import { processOrder } from "../services/orders/orderService";
// Intentional architecture violation: a controller reaching into the database layer.
import { OrderRepository } from "../database/repository";
import { Money } from "@shared/money";

const repo = new OrderRepository();

export async function placeOrder(req: Request, res: Response) {
  const total = Money.fromCents(req.body.totalCents);
  const order = await processOrder(req.body.userId, req.body.items, total);
  res.json(order);
}

export async function orderReport(req: Request, res: Response) {
  const order = await repo.findById(req.params.id);
  // Dynamic import: loaded on demand.
  const { renderSalesReport } = await import("../reports/salesReport");
  res.send(renderSalesReport([order]));
}
