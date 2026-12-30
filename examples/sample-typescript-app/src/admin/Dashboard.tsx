import React, { useState } from "react";
import { Money } from "@shared/money";
import type { LineItem } from "../services/orders/orderService";

interface Props {
  items: LineItem[];
  totalCents: number;
}

export function Dashboard({ items, totalCents }: Props) {
  const [open, setOpen] = useState(false);
  const total = Money.fromCents(totalCents);
  return (
    <section className="dashboard">
      <h1>Orders {items.length > 0 ? `(${items.length})` : "<none>"}</h1>
      <button onClick={() => setOpen(!open)}>Toggle</button>
      {open && <p>Total: {total.format()}</p>}
    </section>
  );
}

export default Dashboard;
