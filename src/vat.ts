/** Nepal VAT helpers (guidance only). Standard rate often 13%. */

export const STANDARD_VAT_RATE = 0.13

export type VatResult = {
  taxableSales: number
  purchasesExVat: number
  outputVat: number
  inputVat: number
  netVat: number
  payable: number
  refundCredit: number
  isNil: boolean
}

export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function parseAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim()
  if (cleaned === '' || cleaned === '-') return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

/** Output VAT on taxable sales at the given rate (default 13%). */
export function outputVatFromSales(
  taxableSales: number,
  rate: number = STANDARD_VAT_RATE,
): number {
  return roundMoney(Math.max(0, taxableSales) * rate)
}

/** Input VAT from taxable purchases at the given rate (default 13%). */
export function inputVatFromPurchases(
  purchasesExVat: number,
  rate: number = STANDARD_VAT_RATE,
): number {
  return roundMoney(Math.max(0, purchasesExVat) * rate)
}

export function buildVatResult(
  taxableSales: number,
  purchasesExVat: number,
  inputVat: number,
  rate: number = STANDARD_VAT_RATE,
): VatResult {
  const sales = Math.max(0, taxableSales)
  const purchases = Math.max(0, purchasesExVat)
  const output = outputVatFromSales(sales, rate)
  const input = roundMoney(Math.max(0, inputVat))
  const net = roundMoney(output - input)
  return {
    taxableSales: roundMoney(sales),
    purchasesExVat: roundMoney(purchases),
    outputVat: output,
    inputVat: input,
    netVat: net,
    payable: Math.max(0, net),
    refundCredit: Math.max(0, -net),
    isNil: sales === 0 && purchases === 0 && input === 0,
  }
}

/** Nepali (Bikram Sambat) month labels for VAT period pickers. */
export const BS_MONTHS: { value: string; label: string }[] = [
  { value: '01', label: 'Baisakh' },
  { value: '02', label: 'Jestha' },
  { value: '03', label: 'Ashadh' },
  { value: '04', label: 'Shrawan' },
  { value: '05', label: 'Bhadra' },
  { value: '06', label: 'Ashwin' },
  { value: '07', label: 'Kartik' },
  { value: '08', label: 'Mangsir' },
  { value: '09', label: 'Poush' },
  { value: '10', label: 'Magh' },
  { value: '11', label: 'Falgun' },
  { value: '12', label: 'Chaitra' },
]

export function monthKey(bsYear: string, month: string): string {
  return `${bsYear.trim()}-${month}`
}

export function formatMonthLabel(bsYear: string, month: string): string {
  const found = BS_MONTHS.find((m) => m.value === month)
  const name = found?.label ?? month
  return `${name} ${bsYear.trim()}`
}
