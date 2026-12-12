import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buildTaxResult,
  formatNpr,
  formatPct,
  reverseSalesFromTds,
  roundMoney,
  type TdsVoucherSummary,
} from './tax'
import TdsVouchers from './TdsVouchers'
import './App.css'

const DEFAULTS = {
  fiscalYear: '2082/83',
  sales: 1_961_663,
  profit: 1_000_000,
  expenses: '' as string | number,
  tdsPaid: 109_683.12,
  fmTds: 89_175.75,
  otherTds: 20_507.37,
  useAutoProfit: false,
}

function parseNum(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim()
  if (cleaned === '' || cleaned === '-') return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

export default function App() {
  const [fiscalYear, setFiscalYear] = useState(DEFAULTS.fiscalYear)
  const [sales, setSales] = useState(String(DEFAULTS.sales))
  const [profit, setProfit] = useState(String(DEFAULTS.profit))
  const [expenses, setExpenses] = useState('')
  const [tdsPaid, setTdsPaid] = useState(String(DEFAULTS.tdsPaid))
  const [useAutoProfit, setUseAutoProfit] = useState(false)
  const [fmTds, setFmTds] = useState(String(DEFAULTS.fmTds))
  const [otherTds, setOtherTds] = useState(String(DEFAULTS.otherTds))
  const [showTdsHelper, setShowTdsHelper] = useState(true)
  const [useVoucherTds, setUseVoucherTds] = useState(false)
  const [voucherSummary, setVoucherSummary] = useState<TdsVoucherSummary | null>(
    null,
  )

  const onVoucherSummary = useCallback((summary: TdsVoucherSummary) => {
    setVoucherSummary(summary)
  }, [])

  // Once the user enters voucher amounts, drive the calculator from the table.
  useEffect(() => {
    if (voucherSummary && voucherSummary.total > 0) {
      setUseVoucherTds(true)
    }
  }, [voucherSummary])

  const salesN = parseNum(sales)
  const profitN = parseNum(profit)
  const expensesN = parseNum(expenses)

  const fromVouchers = useVoucherTds && voucherSummary !== null

  const tdsN = fromVouchers ? voucherSummary.total : parseNum(tdsPaid)
  const fmTdsN = fromVouchers ? voucherSummary.fmTotal : parseNum(fmTds)
  const otherTdsN = fromVouchers ? voucherSummary.otherTotal : parseNum(otherTds)

  const taxableProfit = useMemo(() => {
    if (useAutoProfit) {
      return roundMoney(Math.max(0, salesN - expensesN))
    }
    return Math.max(0, profitN)
  }, [useAutoProfit, salesN, expensesN, profitN])

  const result = useMemo(
    () => buildTaxResult(taxableProfit, tdsN),
    [taxableProfit, tdsN],
  )

  const fmSales = reverseSalesFromTds(fmTdsN, 0.15)
  const otherSales = reverseSalesFromTds(otherTdsN, 0.015)
  const impliedSales = roundMoney(fmSales + otherSales)

  function resetDefaults() {
    setFiscalYear(DEFAULTS.fiscalYear)
    setSales(String(DEFAULTS.sales))
    setProfit(String(DEFAULTS.profit))
    setExpenses('')
    setTdsPaid(String(DEFAULTS.tdsPaid))
    setUseAutoProfit(false)
    setFmTds(String(DEFAULTS.fmTds))
    setOtherTds(String(DEFAULTS.otherTds))
    setUseVoucherTds(false)
  }

  return (
    <div className="page">
      <header className="hero">
        <p className="brand">Milan Nursery Tax Helper</p>
        <h1>Estimate income tax for FY {fiscalYear}</h1>
        <p className="lede">
          Quick sole-prop calculator for Milan Nursery working figures — edit
          any field, or enter TDS vouchers below.
        </p>
      </header>

      <main className="layout">
        <section className="panel" aria-labelledby="inputs-heading">
          <div className="panel-head">
            <h2 id="inputs-heading">Inputs</h2>
            <button type="button" className="linkish" onClick={resetDefaults}>
              Reset defaults
            </button>
          </div>

          <label className="field">
            <span>Fiscal year</span>
            <input
              value={fiscalYear}
              onChange={(e) => setFiscalYear(e.target.value)}
              inputMode="text"
            />
          </label>

          <label className="field">
            <span>Sales amount (NPR)</span>
            <input
              value={sales}
              onChange={(e) => setSales(e.target.value)}
              inputMode="decimal"
            />
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={useAutoProfit}
              onChange={(e) => setUseAutoProfit(e.target.checked)}
            />
            <span>Auto profit = sales − expenses</span>
          </label>

          {useAutoProfit ? (
            <label className="field">
              <span>Expenses (NPR, optional)</span>
              <input
                value={expenses}
                onChange={(e) => setExpenses(e.target.value)}
                inputMode="decimal"
                placeholder="0"
              />
            </label>
          ) : (
            <div className="field">
              <label className="field-label" htmlFor="profit-input">
                Taxable profit (NPR)
              </label>
              <input
                id="profit-input"
                value={profit}
                onChange={(e) => setProfit(e.target.value)}
                inputMode="decimal"
              />
              <p className="field-hint">
                Any amount works (e.g. 5L / 10L / 15L / 20L). Try:
              </p>
              <div className="presets" role="group" aria-label="Profit presets">
                {[500_000, 1_000_000, 1_500_000, 2_000_000].map((n) => (
                  <button
                    key={n}
                    type="button"
                    className="preset"
                    onClick={() => setProfit(String(n))}
                  >
                    {(n / 100_000).toFixed(0)}L
                  </button>
                ))}
              </div>
            </div>
          )}

          <label className="check">
            <input
              type="checkbox"
              checked={useVoucherTds}
              onChange={(e) => setUseVoucherTds(e.target.checked)}
            />
            <span>Use TDS from voucher table</span>
          </label>

          <label className="field">
            <span>
              TDS already paid (NPR)
              {fromVouchers ? ' — from vouchers' : ''}
            </span>
            <input
              value={fromVouchers ? String(voucherSummary.total) : tdsPaid}
              onChange={(e) => {
                setUseVoucherTds(false)
                setTdsPaid(e.target.value)
              }}
              inputMode="decimal"
              readOnly={fromVouchers}
            />
          </label>

          <div className="helper-toggle">
            <button
              type="button"
              className="linkish"
              onClick={() => setShowTdsHelper((v) => !v)}
              aria-expanded={showTdsHelper}
            >
              {showTdsHelper ? 'Hide' : 'Show'} TDS → sales helper
            </button>
          </div>

          {showTdsHelper && (
            <div className="helper-block">
              <p className="helper-note">
                Optional: reverse-estimate billed sales from TDS at known rates
                (FM @ 15%, other payers @ 1.5%). Filled from vouchers when that
                option is on.
              </p>
              <label className="field">
                <span>Finance Ministry TDS @ 15% (NPR)</span>
                <input
                  value={fromVouchers ? String(voucherSummary.fmTotal) : fmTds}
                  onChange={(e) => {
                    setUseVoucherTds(false)
                    setFmTds(e.target.value)
                  }}
                  inputMode="decimal"
                  readOnly={fromVouchers}
                />
              </label>
              <label className="field">
                <span>Other TDS @ 1.5% (NPR)</span>
                <input
                  value={
                    fromVouchers ? String(voucherSummary.otherTotal) : otherTds
                  }
                  onChange={(e) => {
                    setUseVoucherTds(false)
                    setOtherTds(e.target.value)
                  }}
                  inputMode="decimal"
                  readOnly={fromVouchers}
                />
              </label>
            </div>
          )}
        </section>

        <section className="panel results" aria-labelledby="results-heading">
          <h2 id="results-heading">Estimated results</h2>
          <p className="fy-tag">Using FY 2082/83 sole-prop slabs</p>

          <dl className="stats">
            <div>
              <dt>Taxable profit</dt>
              <dd>{formatNpr(result.taxableProfit)}</dd>
            </div>
            <div>
              <dt>Tax before TDS</dt>
              <dd>{formatNpr(result.taxBeforeTds)}</dd>
            </div>
            <div>
              <dt>Effective rate</dt>
              <dd>{formatPct(result.effectiveRate)}</dd>
            </div>
            <div>
              <dt>TDS credit</dt>
              <dd>{formatNpr(Math.max(0, tdsN))}</dd>
            </div>
            <div className={result.netPayable > 0 ? 'emphasis due' : 'emphasis ok'}>
              <dt>{result.netPayable > 0 ? 'Net payable' : 'Surplus (credit)'}</dt>
              <dd>
                {result.netPayable > 0
                  ? formatNpr(result.netPayable)
                  : formatNpr(result.surplus)}
              </dd>
            </div>
          </dl>

          <h3>Slab breakdown</h3>
          <ul className="breakdown">
            {result.breakdown.length === 0 ? (
              <li>No taxable profit.</li>
            ) : (
              result.breakdown.map((row) => (
                <li key={row.label}>
                  <span>{row.label}</span>
                  <span>
                    {formatNpr(row.amountInSlab)} → {formatNpr(row.tax)}
                  </span>
                </li>
              ))
            )}
          </ul>

          {showTdsHelper && (
            <>
              <h3>Reverse sales from TDS</h3>
              <ul className="breakdown">
                <li>
                  <span>FM sales (TDS ÷ 15%)</span>
                  <span>{formatNpr(fmSales)}</span>
                </li>
                <li>
                  <span>Other sales (TDS ÷ 1.5%)</span>
                  <span>{formatNpr(otherSales)}</span>
                </li>
                <li className="total">
                  <span>Implied billed sales</span>
                  <span>{formatNpr(impliedSales)}</span>
                </li>
              </ul>
              <p className="hint">
                Cash / walk-in sales are not included in TDS-implied figures.
              </p>
            </>
          )}
        </section>
      </main>

      <TdsVouchers onSummaryChange={onVoucherSummary} />

      <section className="panel checklist" aria-labelledby="checklist-heading">
        <h2 id="checklist-heading">Before you file on IRD</h2>
        <p className="helper-note">
          Copy numbers from this app into the IRD portal yourself. Check these
          first:
        </p>
        <ol className="check-list">
          <li>Confirm Milan Nursery <strong>PAN is Active</strong> (dashboard).</li>
          <li>File for FY <strong>2082/83</strong> (not the running 2083/84 year).</li>
          <li>Sales / profit / TDS match your bills and vouchers.</li>
          <li>Claim only TDS vouchers for this PAN and year.</li>
          <li>Complete Estimated Return first if the portal requires it.</li>
          <li>
            File on{' '}
            <a href="https://taxpayerportalb.ird.gov.np/" target="_blank" rel="noreferrer">
              taxpayerportalb.ird.gov.np
            </a>
            ; if ATR says PAN does not exist, skip ATR and use Services or your tax office.
          </li>
          <li>Add cash / walk-in sales if any (TDS-implied sales miss these).</li>
          <li>Keep expense bills if you deduct expenses.</li>
          <li>Do not mix Milan Flora Nursery VAT into this return.</li>
          <li>Tax clearance stays empty until the return is filed — that is normal.</li>
        </ol>
      </section>

      <footer className="disclaimer" role="note">
        <strong>Disclaimer:</strong> Guidance only — not legal advice and not an
        IRD filing. Tax rules change; confirm rates and your return on{' '}
        <a href="https://ird.gov.np/" target="_blank" rel="noreferrer">
          IRD Nepal
        </a>{' '}
        or with a licensed tax professional before you act.
      </footer>
    </div>
  )
}
