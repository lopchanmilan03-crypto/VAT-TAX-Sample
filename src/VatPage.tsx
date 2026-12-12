import { useCallback, useEffect, useMemo, useState } from 'react'
import { formatNpr } from './tax'
import {
  BS_MONTHS,
  STANDARD_VAT_RATE,
  buildVatResult,
  formatMonthLabel,
  inputVatFromPurchases,
  monthKey,
  parseAmount,
} from './vat'

const STORAGE_KEY = 'milan-flora-vat-inputs-v1'

type MonthInputs = {
  taxableSales: string
  purchasesExVat: string
  inputVat: string
  useAutoInputVat: boolean
  notes: string
}

type PersistedVat = {
  bsYear: string
  month: string
  firmName: string
  vatPanNote: string
  months: Record<string, MonthInputs>
}

const EMPTY_MONTH: MonthInputs = {
  taxableSales: '',
  purchasesExVat: '',
  inputVat: '',
  useAutoInputVat: true,
  notes: '',
}

const DEFAULTS: PersistedVat = {
  bsYear: '2083',
  month: '08', // Mangsir-ish working default; user can change
  firmName: 'Milan Flora Nursery',
  vatPanNote: '',
  months: {},
}

function loadVat(): PersistedVat {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULTS, months: {} }
    const parsed = JSON.parse(raw) as Partial<PersistedVat>
    return {
      ...DEFAULTS,
      ...parsed,
      months:
        parsed.months && typeof parsed.months === 'object' ? parsed.months : {},
    }
  } catch {
    return { ...DEFAULTS, months: {} }
  }
}

export default function VatPage() {
  const [stored] = useState(() => loadVat())
  const [bsYear, setBsYear] = useState(stored.bsYear)
  const [month, setMonth] = useState(stored.month)
  const [firmName, setFirmName] = useState(stored.firmName)
  const [vatPanNote, setVatPanNote] = useState(stored.vatPanNote)
  const [months, setMonths] = useState<Record<string, MonthInputs>>(
    stored.months,
  )
  const [firmSaveLabel, setFirmSaveLabel] = useState('Save')
  const [firmSavedAt, setFirmSavedAt] = useState<number | null>(null)

  const key = monthKey(bsYear, month)
  const current: MonthInputs = months[key] ?? EMPTY_MONTH

  function patchMonth(patch: Partial<MonthInputs>) {
    setMonths((prev) => ({
      ...prev,
      [key]: { ...(prev[key] ?? EMPTY_MONTH), ...patch },
    }))
  }

  const persistVat = useCallback((payload: PersistedVat) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload))
      return true
    } catch {
      // ignore quota / private mode
      return false
    }
  }, [])

  useEffect(() => {
    const payload: PersistedVat = {
      bsYear,
      month,
      firmName,
      vatPanNote,
      months,
    }
    persistVat(payload)
  }, [bsYear, month, firmName, vatPanNote, months, persistVat])

  function saveFirmNotes() {
    const payload: PersistedVat = {
      bsYear,
      month,
      firmName,
      vatPanNote,
      months,
    }
    const ok = persistVat(payload)
    if (!ok) return
    setFirmSavedAt(Date.now())
    setFirmSaveLabel('Saved')
    window.setTimeout(() => setFirmSaveLabel('Save'), 2000)
  }

  const firmSavedFeedback =
    firmSavedAt === null
      ? null
      : firmSaveLabel === 'Saved'
        ? 'Saved just now'
        : `Saved ${new Date(firmSavedAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}`

  const salesN = parseAmount(current.taxableSales)
  const purchasesN = parseAmount(current.purchasesExVat)
  const autoInput = inputVatFromPurchases(purchasesN)
  const inputN = current.useAutoInputVat
    ? autoInput
    : parseAmount(current.inputVat)

  const result = useMemo(
    () => buildVatResult(salesN, purchasesN, inputN),
    [salesN, purchasesN, inputN],
  )

  const periodLabel = formatMonthLabel(bsYear, month)
  const ratePct = (STANDARD_VAT_RATE * 100).toFixed(0)
  const firmLabel = firmName.trim() || '—'

  function clearThisMonth() {
    setMonths((prev) => {
      const next = { ...prev }
      delete next[key]
      return next
    })
  }

  return (
    <div className="page-section">
      <header className="section-intro">
        <p className="firm-tag">{firmLabel} VAT</p>
        <h1>Monthly VAT helper</h1>
        <p className="lede">
          Enter taxable sales and purchases with VAT for one month. See output
          VAT, input VAT, and what you may need to pay or claim. Guidance only —
          keep Flora separate from Milan Nursery PAN.
        </p>
      </header>

      <main className="layout">
        <section className="panel" aria-labelledby="vat-inputs-heading">
          <div className="panel-head">
            <h2 id="vat-inputs-heading">This month’s figures</h2>
            <button type="button" className="linkish" onClick={clearThisMonth}>
              Clear month
            </button>
          </div>

          <div className="prep-grid">
            <label className="field">
              <span>BS year</span>
              <input
                value={bsYear}
                onChange={(e) => setBsYear(e.target.value)}
                inputMode="numeric"
                placeholder="2083"
              />
            </label>
            <label className="field">
              <span>Month</span>
              <select
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                aria-label="VAT month"
              >
                {BS_MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <p className="period-chip" aria-live="polite">
            Working on: <strong>{periodLabel}</strong>
          </p>

          <label className="field">
            <span>Taxable sales (NPR, before VAT)</span>
            <input
              value={current.taxableSales}
              onChange={(e) => patchMonth({ taxableSales: e.target.value })}
              inputMode="decimal"
              placeholder="0"
            />
            <span className="field-hint">
              Sales that attract {ratePct}% VAT. Exempt sales stay out of this
              box.
            </span>
          </label>

          <div className="section-label">Purchases with VAT</div>

          <label className="field">
            <span>Purchases with VAT invoice (NPR, before VAT)</span>
            <input
              value={current.purchasesExVat}
              onChange={(e) => patchMonth({ purchasesExVat: e.target.value })}
              inputMode="decimal"
              placeholder="0"
            />
            <span className="field-hint">
              Only bills that show VAT in Flora’s name. Plain / PAN-only bills
              usually cannot give input credit.
            </span>
          </label>

          <label className="check">
            <input
              type="checkbox"
              checked={current.useAutoInputVat}
              onChange={(e) =>
                patchMonth({ useAutoInputVat: e.target.checked })
              }
            />
            <span>Auto input VAT = purchases × {ratePct}%</span>
          </label>

          <label className="field">
            <span>
              Input VAT (NPR)
              {current.useAutoInputVat ? ' — auto' : ' — from invoices'}
            </span>
            <input
              value={
                current.useAutoInputVat
                  ? String(autoInput || '')
                  : current.inputVat
              }
              onChange={(e) => {
                patchMonth({
                  useAutoInputVat: false,
                  inputVat: e.target.value,
                })
              }}
              inputMode="decimal"
              readOnly={current.useAutoInputVat}
              placeholder="0"
            />
          </label>

          <label className="field">
            <span>Notes (optional)</span>
            <textarea
              value={current.notes}
              onChange={(e) => patchMonth({ notes: e.target.value })}
              rows={2}
              placeholder="e.g. mixed supplier bills, pending invoices"
            />
          </label>
        </section>

        <section className="panel results" aria-labelledby="vat-results-heading">
          <h2 id="vat-results-heading">VAT summary</h2>
          <p className="fy-tag">
            {firmLabel} · {periodLabel} · standard rate {ratePct}%
          </p>

          <dl className="stats">
            <div>
              <dt>Firm</dt>
              <dd>{firmLabel}</dd>
            </div>
            <div>
              <dt>Taxable sales</dt>
              <dd>{formatNpr(result.taxableSales)}</dd>
            </div>
            <div>
              <dt>Purchases (ex-VAT)</dt>
              <dd>{formatNpr(result.purchasesExVat)}</dd>
            </div>
            <div>
              <dt>Output VAT ({ratePct}%)</dt>
              <dd>{formatNpr(result.outputVat)}</dd>
            </div>
            <div>
              <dt>Input VAT</dt>
              <dd>{formatNpr(result.inputVat)}</dd>
            </div>
            <div
              className={
                result.payable > 0
                  ? 'emphasis due'
                  : result.refundCredit > 0
                    ? 'emphasis ok'
                    : 'emphasis ok'
              }
            >
              <dt>
                {result.payable > 0
                  ? 'Net VAT payable'
                  : result.refundCredit > 0
                    ? 'Net VAT credit / refund'
                    : 'Net VAT'}
              </dt>
              <dd>
                {result.payable > 0
                  ? formatNpr(result.payable)
                  : result.refundCredit > 0
                    ? formatNpr(result.refundCredit)
                    : formatNpr(0)}
              </dd>
            </div>
          </dl>

          {result.isNil && (
            <div className="nil-banner" role="status">
              <strong>Nil return reminder:</strong> Sales and VAT purchases are
              zero for {periodLabel}. You may still need to file a{' '}
              <em>nil</em> VAT return on IRD for this month — check the portal
              deadline (often about 25 days after month-end).
            </div>
          )}

          <h3>How the numbers work</h3>
          <ul className="breakdown">
            <li>
              <span>Output VAT</span>
              <span>
                {formatNpr(result.taxableSales)} × {ratePct}% ={' '}
                {formatNpr(result.outputVat)}
              </span>
            </li>
            <li>
              <span>Input VAT</span>
              <span>{formatNpr(result.inputVat)}</span>
            </li>
            <li className="total">
              <span>Output − input</span>
              <span>{formatNpr(result.netVat)}</span>
            </li>
          </ul>
        </section>
      </main>

      <section className="panel ird-prep" aria-labelledby="vat-firm-heading">
        <div className="panel-head">
          <h2 id="vat-firm-heading">Firm notes (optional)</h2>
          <div className="save-actions">
            {firmSavedFeedback ? (
              <span className="save-status" aria-live="polite">
                {firmSavedFeedback}
              </span>
            ) : null}
            <button type="button" className="btn" onClick={saveFirmNotes}>
              {firmSaveLabel}
            </button>
          </div>
        </div>
        <p className="helper-note">
          Auto-saved in this browser with your monthly figures; use Save for a
          clear confirmation. Not sent to IRD.
        </p>
        <div className="prep-grid">
          <label className="field">
            <span>Firm name</span>
            <input
              value={firmName}
              onChange={(e) => setFirmName(e.target.value)}
            />
          </label>
          <label className="field">
            <span>VAT / PAN note</span>
            <input
              value={vatPanNote}
              onChange={(e) => setVatPanNote(e.target.value)}
              placeholder="Flora’s own PAN / VAT no. when known"
            />
          </label>
        </div>
      </section>

      <section className="panel checklist" aria-labelledby="vat-check-heading">
        <h2 id="vat-check-heading">Simple monthly checklist</h2>
        <ol className="check-list">
          <li>
            Use <strong>{firmLabel}</strong> only — not Milan Nursery PAN
            figures.
          </li>
          <li>
            Issue proper <strong>VAT tax invoices</strong> on taxable sales.
          </li>
          <li>
            Claim input VAT only from supplier <strong>VAT tax invoices</strong>{' '}
            in Flora’s name.
          </li>
          <li>
            File the VAT return for <strong>{periodLabel}</strong> even if
            sales were zero (nil return).
          </li>
          <li>
            Pay any net VAT due by the IRD deadline after month-end (confirm on
            the portal).
          </li>
          <li>
            File on{' '}
            <a
              href="https://taxpayerportalb.ird.gov.np/"
              target="_blank"
              rel="noreferrer"
            >
              taxpayerportalb.ird.gov.np
            </a>
            .
          </li>
        </ol>
      </section>
    </div>
  )
}
