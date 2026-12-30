export class Money {
  private constructor(readonly cents: number) {}

  static fromCents(cents: number): Money {
    if (!Number.isInteger(cents)) {
      throw new Error("cents must be an integer");
    }
    return new Money(cents);
  }

  add(other: Money): Money {
    return new Money(this.cents + other.cents);
  }

  format(): string {
    return `$${(this.cents / 100).toFixed(2)}`;
  }
}
