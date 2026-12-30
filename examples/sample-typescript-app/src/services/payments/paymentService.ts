import { Money } from "@shared/money";
import { AppError } from "@shared/errors";
// Intentional circular dependency: payments -> orders -> payments.
import { markRefunded } from "../orders/orderService";
import { featureFlags } from "../../config/flags";

export interface Receipt {
  id: string;
  amount: number;
}

export async function chargeCard(userId: string, amount: Money): Promise<Receipt> {
  if (amount.cents <= 0) {
    throw new AppError("invalid amount", 400);
  }
  return { id: `rcpt_${userId}_${Date.now()}`, amount: amount.cents };
}

export async function refund(orderId: string): Promise<void> {
  if (featureFlags.refunds) {
    await markRefunded(orderId);
  }
}
