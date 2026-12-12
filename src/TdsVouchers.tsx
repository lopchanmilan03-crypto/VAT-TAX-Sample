import { useEffect, useMemo, useState } from 'react'
import {
  createEmptyVoucher,
  formatNpr,
  isFinanceMinistryPayer,
  summarizeTdsVouchers,
  type TdsVoucher,
  type TdsVoucherSummary,
} from './tax'

const STORAGE_KEY = 'milan-nursery-tds-vouchers-v1'

const COLUMNS: { key: keyof Omit<TdsVoucher, 'id'>; label: string; inputMode?: string }[] = [
  { key: 'taxOffice', label: 'Tax office' },
  { key: 'voucherNo', label: 'Voucher no' },
  { key: 'company', label: 'Company' },
  { key: 'date', label: 'Date' },
  { key: 'revenueAccount', label: 'Revenue account' },
  { key: 'amount', label: 'Amount', inputMode: 'decimal' },
  { key: 'taxReturnType', label: 'Tax return type' },
]

function loadVouchers(): TdsVoucher[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return [createEmptyVoucher()]
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed) || parsed.length === 0) return [createEmptyVoucher()]
    return parsed.map((row) => ({
      ...createEmptyVoucher(),
      ...(typeof row === 'object' && row ? row : {}),
      id:
        typeof row === 'object' &&
        row &&
        'id' in row &&
        typeof (row as TdsVoucher).id === 'string'
          ? (row as TdsVoucher).id
          : createEmptyVoucher().id,
    }))
  } catch {
    return [createEmptyVoucher()]
  }
}

type Props = {
  onSummaryChange: (summary: TdsVoucherSummary) => void
}

export default function TdsVouchers({ onSummaryChange }: Props) {
  const [vouchers, setVouchers] = useState<TdsVoucher[]>(() => loadVouchers())

  const summary = useMemo(() => summarizeTdsVouchers(vouchers), [vouchers])

  useEffect(() => {
    onSummaryChange(summary)
  }, [summary, onSummaryChange])

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(vouchers))
    } catch {
      // ignore quota / private mode
    }
  }, [vouchers])

  function updateRow(id: string, key: keyof Omit<TdsVoucher, 'id'>, value: string) {
    setVouchers((rows) =>
      rows.map((row) => (row.id === id ? { ...row, [key]: value } : row)),
    )
  }

  function addRow() {
    setVouchers((rows) => [...rows, createEmptyVoucher()])
  }

  function deleteRow(id: string) {
    setVouchers((rows) => {
      const next = rows.filter((row) => row.id !== id)
      return next.length === 0 ? [createEmptyVoucher()] : next
    })
  }

  function clearAll() {
    setVouchers([createEmptyVoucher()])
  }

  return (
    <section className="panel vouchers" aria-labelledby="vouchers-heading">
      <div className="panel-head">
        <h2 id="vouchers-heading">TDS payment vouchers</h2>
        <div className="voucher-actions">
          <button type="button" className="linkish" onClick={clearAll}>
            Clear
          </button>
          <button type="button" className="btn" onClick={addRow}>
            Add row
          </button>
        </div>
      </div>

      <p className="helper-note">
        Enter each voucher (or paste amounts). Company names with “Finance
        Ministry” count @ 15%; all others @ 1.5%. Totals feed the tax calculator
        above. Saved in this browser.
      </p>

      <div className="voucher-scroll">
        <table className="voucher-table">
          <thead>
            <tr>
              {COLUMNS.map((col) => (
                <th key={col.key} scope="col">
                  {col.label}
                </th>
              ))}
              <th scope="col" className="col-actions">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {vouchers.map((row) => {
              const fm = isFinanceMinistryPayer(row.company)
              return (
                <tr key={row.id} className={fm ? 'is-fm' : undefined}>
                  {COLUMNS.map((col) => (
                    <td key={col.key} data-label={col.label}>
                      <input
                        value={row[col.key]}
                        onChange={(e) => updateRow(row.id, col.key, e.target.value)}
                        inputMode={
                          col.inputMode as
                            | 'decimal'
                            | 'text'
                            | 'numeric'
                            | undefined
                        }
                        aria-label={col.label}
                        placeholder={col.key === 'amount' ? '0.00' : ''}
                      />
                    </td>
                  ))}
                  <td className="col-actions" data-label="Delete">
                    <button
                      type="button"
                      className="linkish danger"
                      onClick={() => deleteRow(row.id)}
                      aria-label="Delete row"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <dl className="voucher-summary">
        <div>
          <dt>Rows with data</dt>
          <dd>{summary.rowCount}</dd>
        </div>
        <div>
          <dt>Total TDS</dt>
          <dd>{formatNpr(summary.total)}</dd>
        </div>
        <div>
          <dt>FM TDS @ 15%</dt>
          <dd>{formatNpr(summary.fmTotal)}</dd>
        </div>
        <div>
          <dt>Other TDS @ 1.5%</dt>
          <dd>{formatNpr(summary.otherTotal)}</dd>
        </div>
        <div>
          <dt>FM sales (÷15%)</dt>
          <dd>{formatNpr(summary.fmSales)}</dd>
        </div>
        <div>
          <dt>Other sales (÷1.5%)</dt>
          <dd>{formatNpr(summary.otherSales)}</dd>
        </div>
        <div className="total">
          <dt>Implied billed sales</dt>
          <dd>{formatNpr(summary.impliedSales)}</dd>
        </div>
      </dl>
    </section>
  )
}
