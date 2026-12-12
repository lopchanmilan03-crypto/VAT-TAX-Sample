/** FY 2082/83 sole-proprietor income-tax slabs (guidance only).
 * First 5L at 0% for proprietorship (1% SST band not applied to prop income).
 * Higher bands follow the common individual table for that year.
 */
export type TaxSlab = {
  upTo: number | null // null = unbounded
  rate: number // 0–1
  label: string
}

export const FY_2082_83_SOLE_PROP_SLABS: TaxSlab[] = [
  { upTo: 500_000, rate: 0, label: 'First NPR 5,00,000 @ 0%' },
  { upTo: 700_000, rate: 0.1, label: 'Next NPR 2,00,000 @ 10%' },
  { upTo: 1_000_000, rate: 0.2, label: 'Next NPR 3,00,000 @ 20%' },
  { upTo: 2_000_000, rate: 0.3, label: 'Next NPR 10,00,000 @ 30%' },
  { upTo: 5_000_000, rate: 0.36, label: 'Next NPR 30,00,000 @ 36%' },
  { upTo: null, rate: 0.39, label: 'Above NPR 50,00,000 @ 39%' },
]

export type SlabBreakdown = {
  label: string
  amountInSlab: number
  rate: number
  tax: number
}

export type TaxResult = {
  taxableProfit: number
  taxBeforeTds: number
  effectiveRate: number
  netPayable: number
  surplus: number
  breakdown: SlabBreakdown[]
}

export function computeIncomeTax(
  taxableProfit: number,
  slabs: TaxSlab[] = FY_2082_83_SOLE_PROP_SLABS,
): { taxBeforeTds: number; breakdown: SlabBreakdown[] } {
  const profit = Math.max(0, taxableProfit)
  const breakdown: SlabBreakdown[] = []
  let remaining = profit
  let lower = 0
  let taxBeforeTds = 0

  for (const slab of slabs) {
    if (remaining <= 0) break
    const upper = slab.upTo
    const width = upper === null ? remaining : Math.max(0, upper - lower)
    const amountInSlab = Math.min(remaining, width)
    const tax = roundMoney(amountInSlab * slab.rate)
    if (amountInSlab > 0) {
      breakdown.push({
        label: slab.label,
        amountInSlab,
        rate: slab.rate,
        tax,
      })
      taxBeforeTds += tax
      remaining -= amountInSlab
    }
    if (upper === null) break
    lower = upper
  }

  return { taxBeforeTds: roundMoney(taxBeforeTds), breakdown }
}

export function buildTaxResult(
  taxableProfit: number,
  tdsPaid: number,
): TaxResult {
  const { taxBeforeTds, breakdown } = computeIncomeTax(taxableProfit)
  const effectiveRate =
    taxableProfit > 0 ? taxBeforeTds / taxableProfit : 0
  const net = roundMoney(taxBeforeTds - Math.max(0, tdsPaid))
  return {
    taxableProfit: roundMoney(Math.max(0, taxableProfit)),
    taxBeforeTds,
    effectiveRate,
    netPayable: Math.max(0, net),
    surplus: Math.max(0, -net),
    breakdown,
  }
}

/** Reverse-estimate sales from TDS amount at a given rate (e.g. 0.15 or 0.015). */
export function reverseSalesFromTds(tdsAmount: number, rate: number): number {
  if (rate <= 0) return 0
  return roundMoney(Math.max(0, tdsAmount) / rate)
}

/** One TDS payment voucher row (IRD-style list). Amount kept as string for editing. */
export type TdsVoucher = {
  id: string
  taxOffice: string
  voucherNo: string
  company: string
  date: string
  revenueAccount: string
  amount: string
  taxReturnType: string
}

export type TdsVoucherSummary = {
  total: number
  fmTotal: number
  otherTotal: number
  fmSales: number
  otherSales: number
  impliedSales: number
  rowCount: number
}

export const FM_TDS_RATE = 0.15
export const OTHER_TDS_RATE = 0.015

export function createEmptyVoucher(): TdsVoucher {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `v-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    taxOffice: '',
    voucherNo: '',
    company: '',
    date: '',
    revenueAccount: '',
    amount: '',
    taxReturnType: '',
  }
}

/** Finance Ministry payers use 15%; everyone else uses 1.5%. */
export function isFinanceMinistryPayer(company: string): boolean {
  const n = company.trim().toLowerCase()
  if (!n) return false
  return (
    n.includes('finance ministry') ||
    n.includes('ministry of finance') ||
    n.includes('fin. ministry') ||
    n.includes('fin ministry') ||
    n.includes('mof') ||
    n.includes('अर्थ मन्त्रालय') ||
    n.includes('अर्थमन्त्रालय') ||
    n.includes('अर्थ मं')
  )
}

export function parseAmount(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim()
  if (cleaned === '' || cleaned === '-') return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

export function summarizeTdsVouchers(
  vouchers: TdsVoucher[],
): TdsVoucherSummary {
  let total = 0
  let fmTotal = 0
  let otherTotal = 0
  let rowCount = 0

  for (const row of vouchers) {
    const amount = parseAmount(row.amount)
    if (amount === 0 && !row.company.trim() && !row.voucherNo.trim()) continue
    rowCount += 1
    if (amount <= 0) continue
    total += amount
    if (isFinanceMinistryPayer(row.company)) fmTotal += amount
    else otherTotal += amount
  }

  total = roundMoney(total)
  fmTotal = roundMoney(fmTotal)
  otherTotal = roundMoney(otherTotal)
  const fmSales = reverseSalesFromTds(fmTotal, FM_TDS_RATE)
  const otherSales = reverseSalesFromTds(otherTotal, OTHER_TDS_RATE)

  return {
    total,
    fmTotal,
    otherTotal,
    fmSales,
    otherSales,
    impliedSales: roundMoney(fmSales + otherSales),
    rowCount,
  }
}

export function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function formatNpr(n: number): string {
  const neg = n < 0
  const abs = Math.abs(n)
  const fixed = abs.toFixed(2)
  const [intPart, dec] = fixed.split('.')
  const withCommas = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '-' : ''}NPR ${withCommas}.${dec}`
}

export function formatPct(rate: number): string {
  return `${(rate * 100).toFixed(2)}%`
}
