import { Money } from "@shared/money";

export function renderSalesReport(orders: Array<{ total?: number }>): string {
  const sum = orders.reduce((acc, o) => acc.add(Money.fromCents(o.total ?? 0)), Money.fromCents(0));
  return `Sales: ${sum.format()} across ${orders.length} orders`;
}
