import { pool } from "./connection";
import { logger } from "@shared/logger";

abstract class Repository<T> {
  constructor(protected table: string) {}

  async findById(id: string): Promise<T> {
    const r = await pool.query(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return r.rows[0] as T;
  }

  async insert(row: Partial<T>): Promise<T> {
    logger.debug(`insert into ${this.table}`);
    const r = await pool.query(`INSERT INTO ${this.table} SELECT * FROM json_populate_record(NULL::${this.table}, $1) RETURNING *`, [row]);
    return r.rows[0] as T;
  }

  async update(id: string, patch: Partial<T>): Promise<void> {
    await pool.query(`UPDATE ${this.table} SET data = data || $2 WHERE id = $1`, [id, patch]);
  }
}

export class UserRepository extends Repository<{ id: string; email: string; name: string }> {
  constructor() {
    super("users");
  }
}

export class OrderRepository extends Repository<Record<string, unknown>> {
  constructor() {
    super("orders");
  }
}

export class InventoryRepository extends Repository<{ sku: string; count: number }> {
  constructor() {
    super("inventory");
  }

  async decrement(sku: string, n: number) {
    await pool.query("UPDATE inventory SET count = count - $2 WHERE sku = $1", [sku, n]);
  }

  async increment(sku: string, n: number) {
    await pool.query("UPDATE inventory SET count = count + $2 WHERE sku = $1", [sku, n]);
  }
}
