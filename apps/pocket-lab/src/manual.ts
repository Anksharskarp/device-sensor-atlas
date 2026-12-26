import { createInstrument } from "@anksharskarp/sensor-atlas-core";

export function emptyTable() {
  return { name: "", quantity: "", unit: "", rows: [{ t: "", value: "" }, { t: "", value: "" }] };
}

export type ManualTable = ReturnType<typeof emptyTable>;

function decimal(text: string) {
  const value = text.trim();
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value) ? Number(value) : NaN;
}

export function manualRun(table: ManualTable) {
  const name = table.name.trim();
  const quantity = table.quantity.trim();
  const unit = table.unit.trim();
  if (!name || !quantity || !unit) throw new Error("Enter a run name, quantity and unit.");
  if (!table.rows.length) throw new Error("Enter at least one reading.");
  const lab = createInstrument({
    channels: { [quantity]: { quantity, unit, clock: "manual" } },
    captureLimit: table.rows.length,
  });
  lab.start(name);
  for (const [index, row] of table.rows.entries()) {
    const t = decimal(row.t);
    const value = decimal(row.value);
    if (!Number.isFinite(t) || !Number.isFinite(value)) {
      throw new Error(`Row ${index + 1} needs a time and a value. Use a period for decimals.`);
    }
    if (!lab.write(quantity, { t, value })) throw new Error(`Row ${index + 1} needs a later time than the previous row.`);
  }
  return lab.lastRun!;
}
