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

const STORAGE_KEY = 'milan-nursery-tax-inputs-v1'

export type IndirectExpense = {
  id: string
  label: string
  amount: string
}

function createEmptyExpense(): IndirectExpense {
  return {
    id:
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `e-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    label: '',
    amount: '',
  }
}

const DEFAULTS = {
  fiscalYear: '2082/83',
  filingYear: '2082/83',
  sales: '1961663',
  cashSales: '',
  purchases: '',
  /** @deprecated Migrated into indirectExpenses on load */
  expenses: '',
  indirectExpenses: [] as IndirectExpense[],
  profit: '1000000',
  tdsPaid: '109683.12',
  fmTds: '89175.75',
  otherTds: '20507.37',
  useAutoProfit: false,
  useVoucherTds: false,
  estimatedReturnFiled: '' as '' | 'yes' | 'no',
  companyName: 'Milan Nursery',
  ownerName: 'लाल बहादुर लोप्चन (Lal Bahadur Lopchan)',
  pan: '600256023',
  taxOfficeNote: '',
  annexNotes: '',
}

type PersistedInputs = typeof DEFAULTS

function parseNum(raw: string): number {
  const cleaned = raw.replace(/,/g, '').trim()
  if (cleaned === '' || cleaned === '-') return 0
  const n = Number(cleaned)
  return Number.isFinite(n) ? n : 0
}

function coerceStoredString(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isFinite(value)) return String(value)
  return ''
}

function normalizeExpenses(
  rows: unknown,
  legacyExpenses?: string,
): IndirectExpense[] {
  if (Array.isArray(rows) && rows.length > 0) {
    return rows.map((row) => {
      const obj = typeof row === 'object' && row ? (row as Record<string, unknown>) : {}
      return {
        id:
          typeof obj.id === 'string' && obj.id
            ? obj.id
            : createEmptyExpense().id,
        label: coerceStoredString(obj.label),
        amount: coerceStoredString(obj.amount),
      }
    })
  }
  const legacy = (legacyExpenses ?? '').trim()
  if (legacy) {
    return [{ ...createEmptyExpense(), label: 'Other expenses', amount: legacy }]
  }
  return [createEmptyExpense()]
}

function loadInputs(): PersistedInputs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      return { ...DEFAULTS, indirectExpenses: [createEmptyExpense()] }
    }
    const parsed = JSON.parse(raw) as Partial<PersistedInputs>
    const merged = { ...DEFAULTS, ...parsed }
    return {
      ...merged,
      indirectExpenses: normalizeExpenses(
        parsed.indirectExpenses,
        typeof parsed.expenses === 'string' ? parsed.expenses : '',
      ),
    }
  } catch {
    return { ...DEFAULTS, indirectExpenses: [createEmptyExpense()] }
  }
}

function sumExpenseAmounts(rows: IndirectExpense[]): number {
  return roundMoney(
    rows.reduce((sum, row) => sum + parseNum(row.amount), 0),
  )
}

function expenseDisplayLabel(row: IndirectExpense, index: number): string {
  const label = row.label.trim()
  return label || `Expense ${index + 1}`
}

export default function PanPage() {
  const [stored] = useState(() => loadInputs())
  const [fiscalYear, setFiscalYear] = useState(stored.fiscalYear)
  const [filingYear, setFilingYear] = useState(stored.filingYear)
  const [sales, setSales] = useState(stored.sales)
  const [cashSales, setCashSales] = useState(stored.cashSales)
  const [purchases, setPurchases] = useState(stored.purchases)
  const [indirectExpenses, setIndirectExpenses] = useState<IndirectExpense[]>(
    stored.indirectExpenses,
  )
  const [profit, setProfit] = useState(stored.profit)
  const [tdsPaid, setTdsPaid] = useState(stored.tdsPaid)
  const [useAutoProfit, setUseAutoProfit] = useState(stored.useAutoProfit)
  const [fmTds, setFmTds] = useState(stored.fmTds)
  const [otherTds, setOtherTds] = useState(stored.otherTds)
  const [showTdsHelper, setShowTdsHelper] = useState(true)
  const [useVoucherTds, setUseVoucherTds] = useState(stored.useVoucherTds)
  const [estimatedReturnFiled, setEstimatedReturnFiled] = useState<
    '' | 'yes' | 'no'
  >(stored.estimatedReturnFiled || '')
  const [companyName, setCompanyName] = useState(stored.companyName)
  const [ownerName, setOwnerName] = useState(stored.ownerName)
  const [pan, setPan] = useState(stored.pan)
  const [taxOfficeNote, setTaxOfficeNote] = useState(stored.taxOfficeNote)
  const [annexNotes, setAnnexNotes] = useState(stored.annexNotes)
  const [voucherSummary, setVoucherSummary] = useState<TdsVoucherSummary | null>(
    null,
  )
  const [copyFlash, setCopyFlash] = useState(false)
  const [prepSaveLabel, setPrepSaveLabel] = useState('Save')
  const [prepSavedAt, setPrepSavedAt] = useState<number | null>(null)

  const onVoucherSummary = useCallback((summary: TdsVoucherSummary) => {
    setVoucherSummary(summary)
  }, [])

  const persistInputs = useCallback((payload: PersistedInputs) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
      return true
    } catch {
      // ignore quota / private mode
      return false
    }
  }, [])

  const buildPayload = useCallback((): PersistedInputs => {
    const expensesTotal = String(sumExpenseAmounts(indirectExpenses) || '')
    return {
      fiscalYear,
      filingYear,
      sales,
      cashSales,
      purchases,
      expenses: expensesTotal,
      indirectExpenses,
      profit,
      tdsPaid,
      fmTds,
      otherTds,
      useAutoProfit,
      useVoucherTds,
      estimatedReturnFiled,
      companyName,
      ownerName,
      pan,
      taxOfficeNote,
      annexNotes,
    }
  }, [
    fiscalYear,
    filingYear,
    sales,
    cashSales,
    purchases,
    indirectExpenses,
    profit,
    tdsPaid,
    fmTds,
    otherTds,
    useAutoProfit,
    useVoucherTds,
    estimatedReturnFiled,
    companyName,
    ownerName,
    pan,
    taxOfficeNote,
    annexNotes,
  ])

  // Once the user enters voucher amounts, drive the calculator from the table.
  useEffect(() => {
    if (voucherSummary && voucherSummary.total > 0) {
      setUseVoucherTds(true)
    }
  }, [voucherSummary])

  useEffect(() => {
    persistInputs(buildPayload())
  }, [buildPayload, persistInputs])

  function savePrepNotes() {
    const ok = persistInputs(buildPayload())
    if (!ok) return
    const now = Date.now()
    setPrepSavedAt(now)
    setPrepSaveLabel('Saved')
    window.setTimeout(() => setPrepSaveLabel('Save'), 2000)
  }

  const prepSavedFeedback =
    prepSavedAt === null
      ? null
      : prepSaveLabel === 'Saved'
        ? 'Saved just now'
        : `Saved ${new Date(prepSavedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`

  const salesN = parseNum(sales)
  const cashSalesN = parseNum(cashSales)
  const purchasesN = parseNum(purchases)
  const expensesN = sumExpenseAmounts(indirectExpenses)
  const filledExpenses = useMemo(
    () =>
      indirectExpenses
        .map((row, index) => ({ row, index }))
        .filter(
          ({ row }) => row.label.trim() !== '' || parseNum(row.amount) !== 0,
        ),
    [indirectExpenses],
  )
  const profitN = parseNum(profit)

  const fromVouchers = useVoucherTds && voucherSummary !== null

  const tdsN = fromVouchers ? voucherSummary.total : parseNum(tdsPaid)
  const fmTdsN = fromVouchers ? voucherSummary.fmTotal : parseNum(fmTds)
  const otherTdsN = fromVouchers ? voucherSummary.otherTotal : parseNum(otherTds)

  const autoProfit = useMemo(
    () => roundMoney(Math.max(0, salesN - purchasesN - expensesN)),
    [salesN, purchasesN, expensesN],
  )

  const taxableProfit = useMemo(() => {
    if (useAutoProfit) return autoProfit
    return Math.max(0, profitN)
  }, [useAutoProfit, autoProfit, profitN])

  const result = useMemo(
    () => buildTaxResult(taxableProfit, tdsN),
    [taxableProfit, tdsN],
  )

  const fmSales = reverseSalesFromTds(fmTdsN, 0.15)
  const otherSales = reverseSalesFromTds(otherTdsN, 0.015)
  const impliedSales = roundMoney(fmSales + otherSales)
  const totalSalesInclCash = roundMoney(salesN + cashSalesN)

  const estimatedLabel =
    estimatedReturnFiled === 'yes'
      ? 'Yes'
      : estimatedReturnFiled === 'no'
        ? 'No'
        : 'Not set'

  const companyLabel = companyName.trim() || '—'

  const irdCopyLines = useMemo(() => {
    const netLabel = result.netPayable > 0 ? 'Net payable' : 'Surplus (credit)'
    const netValue =
      result.netPayable > 0 ? result.netPayable : result.surplus
    const expenseLines =
      filledExpenses.length === 0
        ? [`Indirect expenses total (NPR): ${formatNpr(0)}`]
        : [
            `Indirect expenses total (NPR): ${formatNpr(expensesN)}`,
            ...filledExpenses.map(
              ({ row, index }) =>
                `  - ${expenseDisplayLabel(row, index)}: ${formatNpr(parseNum(row.amount))}`,
            ),
          ]
    return [
      `${companyLabel} — IRD copy sheet`,
      `Company: ${companyLabel}`,
      `Owner: ${ownerName || '—'}`,
      `PAN: ${pan || '—'}`,
      `Fiscal year: ${fiscalYear}`,
      `Filing year: ${filingYear}`,
      `Tax office note: ${taxOfficeNote || '—'}`,
      `Estimated return filed: ${estimatedLabel}`,
      ``,
      `Sales (NPR): ${formatNpr(salesN)}`,
      `Cash / walk-in sales (NPR): ${formatNpr(cashSalesN)}`,
      `Total sales incl. cash (NPR): ${formatNpr(totalSalesInclCash)}`,
      `Purchases / COGS (NPR): ${formatNpr(purchasesN)}`,
      ...expenseLines,
      `Taxable profit (NPR): ${formatNpr(result.taxableProfit)}`,
      `Tax before TDS (NPR): ${formatNpr(result.taxBeforeTds)}`,
      `TDS credit (NPR): ${formatNpr(Math.max(0, tdsN))}`,
      `${netLabel} (NPR): ${formatNpr(netValue)}`,
      `Implied sales from TDS (NPR): ${formatNpr(impliedSales)}`,
      ``,
      `Annex / B2B notes: ${annexNotes || '—'}`,
    ]
  }, [
    companyLabel,
    ownerName,
    pan,
    fiscalYear,
    filingYear,
    taxOfficeNote,
    estimatedLabel,
    salesN,
    cashSalesN,
    totalSalesInclCash,
    purchasesN,
    expensesN,
    filledExpenses,
    result,
    tdsN,
    impliedSales,
    annexNotes,
  ])

  async function copyIrdSheet() {
    const text = irdCopyLines.join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopyFlash(true)
      window.setTimeout(() => setCopyFlash(false), 2000)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = text
      document.body.appendChild(ta)
      ta.select()
      try {
        document.execCommand('copy')
        setCopyFlash(true)
        window.setTimeout(() => setCopyFlash(false), 2000)
      } finally {
        document.body.removeChild(ta)
      }
    }
  }

  function updateExpense(
    id: string,
    key: 'label' | 'amount',
    value: string,
  ) {
    setIndirectExpenses((rows) =>
      rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    )
  }

  function addExpense() {
    setIndirectExpenses((rows) => [...rows, createEmptyExpense()])
  }

  function removeExpense(id: string) {
    setIndirectExpenses((rows) => {
      const next = rows.filter((row) => row.id !== id)
      return next.length === 0 ? [createEmptyExpense()] : next
    })
  }

  function resetDefaults() {
    setFiscalYear(DEFAULTS.fiscalYear)
    setFilingYear(DEFAULTS.filingYear)
    setSales(DEFAULTS.sales)
    setCashSales(DEFAULTS.cashSales)
    setPurchases(DEFAULTS.purchases)
    setIndirectExpenses([createEmptyExpense()])
    setProfit(DEFAULTS.profit)
    setTdsPaid(DEFAULTS.tdsPaid)
    setUseAutoProfit(DEFAULTS.useAutoProfit)
    setFmTds(DEFAULTS.fmTds)
    setOtherTds(DEFAULTS.otherTds)
    setUseVoucherTds(false)
    setEstimatedReturnFiled(DEFAULTS.estimatedReturnFiled)
    setCompanyName(DEFAULTS.companyName)
    setOwnerName(DEFAULTS.ownerName)
    setPan(DEFAULTS.pan)
    setTaxOfficeNote(DEFAULTS.taxOfficeNote)
    setAnnexNotes(DEFAULTS.annexNotes)
  }

  return (
    <div className="page-section">
      <header className="section-intro">
        <p className="firm-tag">{companyLabel} PAN</p>
        <h1>Yearly income tax for FY {fiscalYear}</h1>
        <p className="lede">
          Sales, purchases, expenses, profit, and TDS — then copy a simple IRD
          sheet. Guidance only; edit any field. Do not mix Flora VAT here.
        </p>
      </header>

      <main className="layout">
        <section className="panel" aria-labelledby="inputs-heading">
          <div className="panel-head">
            <h2 id="inputs-heading">Sales, costs &amp; profit</h2>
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

          <label className="field">
            <span>Cash / walk-in sales (NPR, optional)</span>
            <input
              value={cashSales}
              onChange={(e) => setCashSales(e.target.value)}
              inputMode="decimal"
              placeholder="0"
            />
            <span className="field-hint">
              Shown on the IRD copy sheet. Add into sales above if you want it
              inside auto profit.
            </span>
          </label>

          <div className="section-label">Purchases &amp; expenses</div>

          <label className="field">
            <span>Purchases / cost of goods (NPR)</span>
            <input
              value={purchases}
              onChange={(e) => setPurchases(e.target.value)}
              inputMode="decimal"
              placeholder="0"
            />
          </label>

          <fieldset className="expense-block">
            <legend className="field-label">Indirect expenses (optional)</legend>
            <div className="expense-head">
              <button type="button" className="linkish" onClick={addExpense}>
                Add expense
              </button>
            </div>
            <p className="field-hint expense-hint">
              Name each cost (rent, transport, wages…) so it shows on the report.
            </p>
            <ul className="expense-list">
              {indirectExpenses.map((row, index) => (
                <li key={row.id} className="expense-row">
                  <label className="expense-label-field">
                    <span className="sr-only">Expense label {index + 1}</span>
                    <input
                      value={row.label}
                      onChange={(e) =>
                        updateExpense(row.id, 'label', e.target.value)
                      }
                      placeholder="e.g. Rent"
                      autoComplete="off"
                    />
                  </label>
                  <label className="expense-amount-field">
                    <span className="sr-only">Amount NPR {index + 1}</span>
                    <input
                      value={row.amount}
                      onChange={(e) =>
                        updateExpense(row.id, 'amount', e.target.value)
                      }
                      inputMode="decimal"
                      placeholder="NPR"
                      autoComplete="off"
                    />
                  </label>
                  <button
                    type="button"
                    className="linkish danger expense-remove"
                    onClick={() => removeExpense(row.id)}
                    aria-label={`Remove expense ${index + 1}`}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
            <p className="expense-total" aria-live="polite">
              Total indirect expenses: <strong>{formatNpr(expensesN)}</strong>
            </p>
          </fieldset>

          <label className="check">
            <input
              type="checkbox"
              checked={useAutoProfit}
              onChange={(e) => setUseAutoProfit(e.target.checked)}
            />
            <span>Auto profit = sales − purchases − indirect expenses</span>
          </label>

          {useAutoProfit ? (
            <p className="auto-profit-readout" aria-live="polite">
              Auto taxable profit: <strong>{formatNpr(autoProfit)}</strong>
            </p>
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

          <div className="section-label">TDS credit</div>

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
              <dt>Sales</dt>
              <dd>{formatNpr(salesN)}</dd>
            </div>
            <div>
              <dt>Purchases / COGS</dt>
              <dd>{formatNpr(purchasesN)}</dd>
            </div>
            <div>
              <dt>Indirect expenses</dt>
              <dd>{formatNpr(expensesN)}</dd>
            </div>
            {filledExpenses.map(({ row, index }) => (
              <div key={row.id} className="stat-sub">
                <dt>{expenseDisplayLabel(row, index)}</dt>
                <dd>{formatNpr(parseNum(row.amount))}</dd>
              </div>
            ))}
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
              <dd>
                {formatPct(result.effectiveRate)}
                <span className="stat-hint">
                  Tax before TDS ÷ taxable profit (not a slab rate).
                </span>
              </dd>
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

      <section className="panel ird-prep" aria-labelledby="ird-prep-heading">
        <div className="panel-head">
          <h2 id="ird-prep-heading">IRD prep notes (optional)</h2>
          <div className="save-actions">
            {prepSavedFeedback ? (
              <span className="save-status" aria-live="polite">
                {prepSavedFeedback}
              </span>
            ) : null}
            <button type="button" className="btn" onClick={savePrepNotes}>
              {prepSaveLabel}
            </button>
          </div>
        </div>
        <p className="helper-note">
          Editable notes for filing. Auto-saved in this browser; use Save for a
          clear confirmation.
        </p>

        <div className="prep-grid">
          <label className="field">
            <span>Company / firm name</span>
            <input
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="e.g. Milan Nursery"
            />
          </label>
          <label className="field">
            <span>Owner name</span>
            <input
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
            />
          </label>
          <label className="field">
            <span>PAN</span>
            <input value={pan} onChange={(e) => setPan(e.target.value)} />
          </label>
          <label className="field">
            <span>Filing year</span>
            <input
              value={filingYear}
              onChange={(e) => setFilingYear(e.target.value)}
            />
          </label>
          <label className="field">
            <span>Estimated return already filed?</span>
            <select
              value={estimatedReturnFiled}
              onChange={(e) =>
                setEstimatedReturnFiled(e.target.value as '' | 'yes' | 'no')
              }
            >
              <option value="">Not set</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
        </div>

        <label className="field">
          <span>Tax office note</span>
          <input
            value={taxOfficeNote}
            onChange={(e) => setTaxOfficeNote(e.target.value)}
            placeholder="e.g. Budanilkantha / Kathmandu office"
          />
        </label>

        <label className="field">
          <span>Notes for Annex / B2B</span>
          <textarea
            value={annexNotes}
            onChange={(e) => setAnnexNotes(e.target.value)}
            rows={3}
            placeholder="B2B bills, annex reminders, missing cash sales, etc."
          />
        </label>
      </section>

      <section className="panel ird-copy" aria-labelledby="ird-copy-heading">
        <div className="panel-head">
          <h2 id="ird-copy-heading">IRD copy sheet</h2>
          <button type="button" className="btn" onClick={copyIrdSheet}>
            {copyFlash ? 'Copied' : 'Copy text'}
          </button>
        </div>
        <p className="helper-note">
          Numbers to paste into the IRD portal. Not a filing.
        </p>
        <dl className="stats copy-stats">
          <div>
            <dt>Company</dt>
            <dd>{companyLabel}</dd>
          </div>
          <div>
            <dt>Owner</dt>
            <dd>{ownerName || '—'}</dd>
          </div>
          <div>
            <dt>PAN</dt>
            <dd>{pan || '—'}</dd>
          </div>
          <div>
            <dt>Filing year</dt>
            <dd>{filingYear || '—'}</dd>
          </div>
          <div>
            <dt>Estimated return filed</dt>
            <dd>{estimatedLabel}</dd>
          </div>
          <div>
            <dt>Sales</dt>
            <dd>{formatNpr(salesN)}</dd>
          </div>
          <div>
            <dt>Cash / walk-in sales</dt>
            <dd>{formatNpr(cashSalesN)}</dd>
          </div>
          <div>
            <dt>Purchases / COGS</dt>
            <dd>{formatNpr(purchasesN)}</dd>
          </div>
          <div>
            <dt>Indirect expenses</dt>
            <dd>{formatNpr(expensesN)}</dd>
          </div>
          {filledExpenses.map(({ row, index }) => (
            <div key={row.id} className="stat-sub">
              <dt>{expenseDisplayLabel(row, index)}</dt>
              <dd>{formatNpr(parseNum(row.amount))}</dd>
            </div>
          ))}
          <div>
            <dt>Taxable profit</dt>
            <dd>{formatNpr(result.taxableProfit)}</dd>
          </div>
          <div>
            <dt>Tax before TDS</dt>
            <dd>{formatNpr(result.taxBeforeTds)}</dd>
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
          <div>
            <dt>Implied sales from TDS</dt>
            <dd>{formatNpr(impliedSales)}</dd>
          </div>
        </dl>
        {(taxOfficeNote || annexNotes) && (
          <div className="copy-notes">
            {taxOfficeNote ? (
              <p>
                <strong>Tax office:</strong> {taxOfficeNote}
              </p>
            ) : null}
            {annexNotes ? (
              <p>
                <strong>Annex / B2B:</strong> {annexNotes}
              </p>
            ) : null}
          </div>
        )}
      </section>

      <TdsVouchers onSummaryChange={onVoucherSummary} />

      <section className="panel checklist" aria-labelledby="checklist-heading">
        <h2 id="checklist-heading">Before you file on IRD</h2>
        <p className="helper-note">
          Copy numbers from this app into the IRD portal yourself. Check these
          first:
        </p>
        <ol className="check-list">
          <li>
            Confirm {companyLabel} <strong>PAN is Active</strong> (dashboard).
          </li>
          <li>
            File for FY <strong>{filingYear || fiscalYear}</strong> (not the
            running year if it has already changed).
          </li>
          <li>
            Sales / purchases / labeled expenses / profit / TDS match your bills.
          </li>
          <li>Claim only TDS vouchers for this PAN and year.</li>
          <li>Complete Estimated Return first if the portal requires it.</li>
          <li>
            File on{' '}
            <a
              href="https://taxpayerportalb.ird.gov.np/"
              target="_blank"
              rel="noreferrer"
            >
              taxpayerportalb.ird.gov.np
            </a>
            ; if ATR says PAN does not exist, skip ATR and use Services or your
            tax office.
          </li>
          <li>Add cash / walk-in sales if any (TDS-implied sales miss these).</li>
          <li>Keep purchase and expense bills if you deduct them.</li>
          <li>Do not mix Milan Flora Nursery VAT into this return.</li>
          <li>
            Tax clearance stays empty until the return is filed — that is normal.
          </li>
        </ol>
      </section>
    </div>
  )
}
