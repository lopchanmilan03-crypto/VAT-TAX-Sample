# Milan Nursery Tax Helper

Vite + React helper with two tabs:

1. **PAN / Income tax** — Milan Nursery yearly income tax (FY **2082/83** sole-prop slabs)
2. **VAT** — Milan Flora Nursery monthly VAT (taxable sales, purchases with VAT, net payable/credit)

**Guidance only — not legal advice or an IRD filing.**

## Quick start

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
npm run test:tax
```

## Tabs & storage

| Tab | Firm | localStorage |
| --- | --- | --- |
| `#pan` | Milan Nursery PAN | `milan-nursery-tax-inputs-v1`, `milan-nursery-tds-vouchers-v1` |
| `#vat` | Milan Flora Nursery VAT | `milan-flora-vat-inputs-v1` (per BS month) |

## PAN defaults

- Fiscal year: `2082/83`
- Sales ≈ NPR 1,961,663
- Profit: NPR 1,000,000
- TDS paid: NPR 109,683.12

See project docs: `docs/milan-nursery-tax-helper-app.md` in the agent store (or ask the coordinator for the usage note).
