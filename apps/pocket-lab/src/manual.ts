import { createInstrument, parseChannelCsv, parseDecimal, type Run } from "@anksharskarp/sensor-atlas-core";

export interface ManualTable {
  name: string;
  quantity: string;
  unit: string;
  source: "rows" | "csv";
  rows: { t: string; value: string }[];
  clock: string;
  csv: string;
  file?: { name: string; text: string };
}

export function emptyTable(): ManualTable {
  return { name: "", quantity: "", unit: "", clock: "", csv: "", source: "rows",
    rows: [{ t: "", value: "" }, { t: "", value: "" }] };
}

export function manualRun(table: ManualTable): Run {
  const name = table.name.trim();
  const quantity = table.quantity.trim();
  const unit = table.unit.trim();
  if (!name || !quantity || !unit) throw new Error("Enter a run name, quantity and unit.");
  if (table.source === "csv") {
    const readings = parseChannelCsv(table.file?.text ?? table.csv);
    if (!readings.length) throw new Error("Include at least one reading after the header.");
    const channel = { quantity, unit, clock: table.clock.trim() || "csv" };
    return { version: 1, name, channels: { [quantity]: channel }, samples: { [quantity]: readings } };
  }
  if (!table.rows.length) throw new Error("Enter at least one reading.");
  const lab = createInstrument({
    channels: { [quantity]: { quantity, unit, clock: "manual" } },
    captureLimit: table.rows.length,
  });
  lab.start(name);
  for (const [index, row] of table.rows.entries()) {
    const t = parseDecimal(row.t);
    const value = parseDecimal(row.value);
    if (!Number.isFinite(t) || !Number.isFinite(value)) {
      throw new Error(`Row ${index + 1} needs a time and a value. Use a period for decimals.`);
    }
    if (!lab.write(quantity, { t, value })) throw new Error(`Row ${index + 1} needs a later time than the previous row.`);
  }
  return lab.lastRun!;
}
