-- Integridad del ledger a nivel de base de datos (defensa en profundidad:
-- el servicio ya valida esto, pero la base no debe aceptar un ledger roto).

-- 1) Ninguna entrada puede ser de monto cero.
ALTER TABLE "LedgerEntry" ADD CONSTRAINT "ledger_entry_nonzero" CHECK ("amountCents" <> 0);

-- 2) Al confirmar (COMMIT), cada transacción debe tener >= 2 entradas que sumen 0.
CREATE OR REPLACE FUNCTION ledger_check_balanced() RETURNS trigger AS $$
DECLARE
  total BIGINT;
  n INT;
BEGIN
  SELECT COALESCE(SUM("amountCents"), 0), COUNT(*)
    INTO total, n
    FROM "LedgerEntry"
   WHERE "transactionId" = NEW."transactionId";
  IF total <> 0 THEN
    RAISE EXCEPTION 'Ledger: la transacción % no cuadra (suma = %)', NEW."transactionId", total;
  END IF;
  IF n < 2 THEN
    RAISE EXCEPTION 'Ledger: la transacción % necesita al menos 2 entradas', NEW."transactionId";
  END IF;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

CREATE CONSTRAINT TRIGGER "ledger_entry_balanced"
  AFTER INSERT ON "LedgerEntry"
  DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION ledger_check_balanced();

-- 3) El ledger es de solo inserción: nada se modifica ni se borra.
--    Las correcciones se hacen con asientos nuevos (reversos).
CREATE OR REPLACE FUNCTION ledger_append_only() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Ledger: % en % no está permitido (solo inserción)', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "ledger_entry_append_only"
  BEFORE UPDATE OR DELETE ON "LedgerEntry"
  FOR EACH ROW EXECUTE FUNCTION ledger_append_only();

CREATE TRIGGER "ledger_transaction_append_only"
  BEFORE UPDATE OR DELETE ON "LedgerTransaction"
  FOR EACH ROW EXECUTE FUNCTION ledger_append_only();
