import dayjs from "dayjs";
import utc from "dayjs/plugin/utc.js";

dayjs.extend(utc);

export function formatPaise(paise) {
  const value = Number(paise) || 0;
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(value));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return `${sign}₹${rupees.toLocaleString("en-IN")}.${String(rem).padStart(2, "0")}`;
}

export function axisMoney(paise) {
  const rupees = (Number(paise) || 0) / 100;
  const sign = rupees < 0 ? "-" : "";
  const abs = Math.abs(rupees);
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(1)}L`;
  if (abs >= 1000) return `${sign}₹${Math.round(abs / 1000)}k`;
  return `${sign}₹${Math.round(abs)}`;
}

export function rupeesToPaise(input) {
  const text = String(input ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, frac = ""] = text.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function percentToBps(input) {
  const text = String(input ?? "").trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return null;
  const [whole, frac = ""] = text.split(".");
  const bps = Number(whole) * 100 + Number(frac.padEnd(2, "0"));
  if (bps <= 0 || bps > 10000) return null;
  return bps;
}

export function bpsToInput(bps) {
  const value = Number(bps) || 0;
  const whole = Math.floor(value / 100);
  const frac = value % 100;
  if (frac === 0) return String(whole);
  return `${whole}.${String(frac).padStart(2, "0").replace(/0$/, "")}`;
}

export function paiseToInput(paise) {
  const abs = Math.abs(Math.trunc(Number(paise) || 0));
  const rupees = Math.floor(abs / 100);
  const rem = abs % 100;
  return rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, "0")}`;
}

export function bpsLabel(bps, unit) {
  const whole = Math.floor(bps / 100);
  const frac = String(bps % 100).padStart(2, "0");
  const shown = frac === "00" ? String(whole) : `${whole}.${frac}`;
  return `${shown}% per ${unit === "MONTH" ? "month" : "year"}`;
}

export function inputDay(value) {
  if (!value) return "";
  return dayjs.utc(value).format("YYYY-MM-DD");
}

export function formatDay(value) {
  if (!value) return "—";
  return dayjs.utc(value).format("D MMM YYYY");
}

export function todayInput() {
  return dayjs.utc().format("YYYY-MM-DD");
}

export function addMonthsInput(start, months) {
  if (!start) return "";
  const count = Number(months);
  if (!Number.isInteger(count) || count < 1) return "";
  return dayjs.utc(start).add(count, "month").format("YYYY-MM-DD");
}

/** Last due date for the selected repayment option: lump-sum due, or start + months. */
export function loanDueInput(form) {
  if (form.repaymentMode === "BULLET") return form.dueDate || "";
  return addMonthsInput(form.startDate, form.tenureMonths);
}

export function formatDays(dayUnits) {
  const halves = Number(dayUnits) || 0;
  const full = Math.floor(halves / 2);
  const half = halves % 2;
  if (halves === 0) return "0 days";
  if (half === 0) return full === 1 ? "1 day" : `${full} days`;
  if (full === 0) return "½ day";
  return `${full}½ days`;
}

export const INTEREST_HELP = {
  NONE: "No interest. They return the same amount you handed over.",
  SIMPLE: "Interest is principal × rate × time. Unpaid interest does not get added to the principal.",
  COMPOUND: "Lump sum only. Interest compounds until the due date, and the principal figure stays the original amount.",
  FLAT: "Interest is fixed on the original principal, then split across the monthly payments.",
  REDUCING: "A fixed EMI. Each month’s interest is charged only on the principal still unpaid.",
};

export const MODE_HELP = {
  BULLET: "One payment at the end, for the principal and the interest.",
  INTEREST_ONLY: "Pay the interest every month. The principal comes back on the last date.",
  EMI: "The same amount every month, made of interest and principal.",
};

export const ALLOWED = {
  NONE: ["BULLET", "EMI"],
  SIMPLE: ["BULLET", "INTEREST_ONLY"],
  COMPOUND: ["BULLET"],
  FLAT: ["BULLET", "EMI"],
  REDUCING: ["EMI"],
};

export const INTEREST_LABEL = {
  NONE: "No interest",
  SIMPLE: "Simple",
  COMPOUND: "Compound",
  FLAT: "Flat",
  REDUCING: "Reducing balance",
};

export const MODE_LABEL = {
  BULLET: "Lump sum at the end",
  INTEREST_ONLY: "Interest only",
  EMI: "EMI",
};

export function whatsappLink(phone, text) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length < 10) return "";
  const withCountry = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text || "")}`;
}
