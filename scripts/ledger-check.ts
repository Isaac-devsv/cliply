/**
 * Verifica el balance de comprobación del ledger.
 * Uso: pnpm ledger:check  (sale con código 1 si el ledger no cuadra)
 */
import { db } from "@/lib/db";
import { getTrialBalance } from "@/lib/ledger";
import { formatUSD } from "@/lib/money";

async function main() {
  const tb = await getTrialBalance();
  console.log(`Transacciones: ${tb.transactionCount}  Entradas: ${tb.entryCount}`);
  for (const [type, cents] of Object.entries(tb.byType)) {
    console.log(`  ${type.padEnd(18)} ${formatUSD(cents).padStart(14)}`);
  }
  console.log(`  ${"TOTAL".padEnd(18)} ${formatUSD(tb.totalCents).padStart(14)}`);
  if (!tb.balanced) {
    console.error("✗ El ledger NO cuadra.", tb.unbalancedTransactionIds);
    process.exitCode = 1;
  } else {
    console.log("✓ El ledger cuadra: la suma de todas las cuentas es 0.");
  }
}

main().finally(() => db.$disconnect());
