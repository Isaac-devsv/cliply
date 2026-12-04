/**
 * Error de regla de negocio con mensaje en español apto para mostrar al usuario.
 * Las server actions lo convierten en un ActionState; cualquier otro error se oculta.
 */
export class DomainError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export class NotFoundError extends DomainError {
  constructor(what = "El recurso") {
    super("NOT_FOUND", `${what} no existe o no tienes acceso`);
  }
}
