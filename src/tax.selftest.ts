import {
  buildTaxResult,
  createEmptyVoucher,
  isFinanceMinistryPayer,
  reverseSalesFromTds,
  roundMoney,
  summarizeTdsVouchers,
} from './tax'
import {
  buildVatResult,
  inputVatFromPurchases,
  monthKey,
  outputVatFromSales,
} from './vat'

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg)
}

const r = buildTaxResult(1_000_000, 109_683.12)
assert(r.taxBeforeTds === 80_000, `expected tax 80000 got ${r.taxBeforeTds}`)
assert(
  Math.abs(r.effectiveRate - 0.08) < 1e-9,
  `expected 8% effective got ${r.effectiveRate}`,
)
assert(r.netPayable === 0, `expected net payable 0 got ${r.netPayable}`)
assert(
  Math.abs(r.surplus - 29_683.12) < 0.001,
  `expected surplus ~29683.12 got ${r.surplus}`,
)

const fm = reverseSalesFromTds(89_175.75, 0.15)
const other = reverseSalesFromTds(20_507.37, 0.015)
assert(fm === 594_505, `expected FM sales 594505 got ${fm}`)
assert(other === 1_367_158, `expected other sales 1367158 got ${other}`)
assert(
  roundMoney(fm + other) === 1_961_663,
  `expected total implied sales 1961663 got ${roundMoney(fm + other)}`,
)

// Any profit amount is supported (5L / 15L / 20L samples)
assert(buildTaxResult(500_000, 0).taxBeforeTds === 0, '5L profit tax should be 0')
assert(
  buildTaxResult(1_500_000, 0).taxBeforeTds === 230_000,
  `15L tax expected 230000 got ${buildTaxResult(1_500_000, 0).taxBeforeTds}`,
)
assert(
  buildTaxResult(2_000_000, 0).taxBeforeTds === 380_000,
  `20L tax expected 380000 got ${buildTaxResult(2_000_000, 0).taxBeforeTds}`,
)

assert(isFinanceMinistryPayer('Finance Ministry'), 'FM English match')
assert(isFinanceMinistryPayer('Ministry of Finance'), 'MoF English match')
assert(isFinanceMinistryPayer('MoF'), 'MoF token match')
assert(!isFinanceMinistryPayer('Shangri-La Development Bank'), 'bank not FM')
assert(!isFinanceMinistryPayer('Thermoforming Pvt Ltd'), 'mof substring false positive')

const vouchers = [
  { ...createEmptyVoucher(), company: 'Finance Ministry', amount: '89,175.75' },
  { ...createEmptyVoucher(), company: 'Hotel Shanker', amount: '10000' },
  { ...createEmptyVoucher(), company: 'NRB', amount: '10507.37' },
]
const vs = summarizeTdsVouchers(vouchers)
assert(vs.fmTotal === 89_175.75, `voucher FM got ${vs.fmTotal}`)
assert(vs.otherTotal === 20_507.37, `voucher other got ${vs.otherTotal}`)
assert(vs.total === 109_683.12, `voucher total got ${vs.total}`)
assert(vs.impliedSales === 1_961_663, `voucher implied sales got ${vs.impliedSales}`)

// Auto profit = sales − purchases − expenses (used by the UI)
const salesSample = 1_961_663
const purchasesSample = 700_000
const expensesSample = 261_663
const autoProfit = roundMoney(
  Math.max(0, salesSample - purchasesSample - expensesSample),
)
assert(autoProfit === 1_000_000, `auto profit expected 1000000 got ${autoProfit}`)
assert(
  buildTaxResult(autoProfit, 109_683.12).taxBeforeTds === 80_000,
  'auto-profit path should match 10L slab tax',
)

// VAT helper (Flora) — 13% standard rate
assert(outputVatFromSales(100_000) === 13_000, 'output VAT 13% on 100k')
assert(inputVatFromPurchases(50_000) === 6_500, 'input VAT 13% on 50k')
const vatPayable = buildVatResult(100_000, 50_000, 6_500)
assert(vatPayable.outputVat === 13_000, `vat output got ${vatPayable.outputVat}`)
assert(vatPayable.payable === 6_500, `vat payable got ${vatPayable.payable}`)
assert(vatPayable.refundCredit === 0, 'no refund when payable')
const vatCredit = buildVatResult(10_000, 100_000, 13_000)
assert(vatCredit.payable === 0, 'no payable when credit')
assert(vatCredit.refundCredit === 11_700, `vat credit got ${vatCredit.refundCredit}`)
const vatNil = buildVatResult(0, 0, 0)
assert(vatNil.isNil === true, 'zero month should be nil')
assert(monthKey('2083', '08') === '2083-08', 'month key format')

console.log('tax.selftest: ok')
