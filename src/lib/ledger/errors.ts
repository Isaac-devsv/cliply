export class LedgerError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LedgerError";
  }
}

/** Las entradas no cuadran, tienen montos inválidos o cuentas mal formadas. */
export class LedgerValidationError extends LedgerError {
  constructor(message: string) {
    super(message);
    this.name = "LedgerValidationError";
  }
}

/** Una cuenta que no puede quedar en negativo quedaría con saldo negativo. */
export class InsufficientFundsError extends LedgerError {
  constructor(
    public readonly accountKey: string,
    public readonly balanceCents: number,
    public readonly requestedCents: number,
  ) {
    super(
      `Fondos insuficientes en ${accountKey}: saldo ${balanceCents}, se requieren ${requestedCents}`,
    );
    this.name = "InsufficientFundsError";
  }
}

/** Se reutilizó una clave de idempotencia con un contenido distinto. */
export class IdempotencyConflictError extends LedgerError {
  constructor(public readonly idempotencyKey: string) {
    super(`La clave de idempotencia "${idempotencyKey}" ya se usó con otro contenido`);
    this.name = "IdempotencyConflictError";
  }
}
