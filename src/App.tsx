import { useEffect, useState } from 'react'
import PanPage from './PanPage'
import VatPage from './VatPage'
import './App.css'

export type AppTab = 'pan' | 'vat'

const TAB_STORAGE_KEY = 'milan-nursery-tax-tab-v1'

function tabFromHash(): AppTab {
  const hash = window.location.hash.replace(/^#/, '').toLowerCase()
  if (hash === 'vat' || hash === 'flora' || hash === 'vat-flora') return 'vat'
  if (hash === 'pan' || hash === 'income' || hash === 'nursery') return 'pan'
  try {
    const saved = localStorage.getItem(TAB_STORAGE_KEY)
    if (saved === 'vat' || saved === 'pan') return saved
  } catch {
    // ignore
  }
  return 'pan'
}

export default function App() {
  const [tab, setTab] = useState<AppTab>(() =>
    typeof window !== 'undefined' ? tabFromHash() : 'pan',
  )

  useEffect(() => {
    function onHash() {
      setTab(tabFromHash())
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const nextHash = tab === 'vat' ? '#vat' : '#pan'
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash)
    }
    try {
      localStorage.setItem(TAB_STORAGE_KEY, tab)
    } catch {
      // ignore
    }
  }, [tab])

  function selectTab(next: AppTab) {
    setTab(next)
  }

  return (
    <div className="page">
      <header className="hero">
        <p className="brand">Milan Nursery Tax Helper</p>
        <p className="lede hero-lede">
          Two firms, two tabs: Milan Nursery yearly income tax (PAN), and Milan
          Flora Nursery monthly VAT. Guidance only — not an IRD filing.
        </p>

        <nav className="tabs" aria-label="Tax helper sections">
          <button
            type="button"
            className={tab === 'pan' ? 'tab active' : 'tab'}
            aria-current={tab === 'pan' ? 'page' : undefined}
            onClick={() => selectTab('pan')}
          >
            PAN / Income tax
            <span className="tab-sub">Milan Nursery</span>
          </button>
          <button
            type="button"
            className={tab === 'vat' ? 'tab active' : 'tab'}
            aria-current={tab === 'vat' ? 'page' : undefined}
            onClick={() => selectTab('vat')}
          >
            VAT
            <span className="tab-sub">Milan Flora Nursery</span>
          </button>
        </nav>
      </header>

      {tab === 'pan' ? <PanPage /> : <VatPage />}

      <footer className="disclaimer" role="note">
        <strong>Disclaimer:</strong> Guidance only — not legal advice and not an
        IRD filing. Tax rules change; confirm rates and your return on{' '}
        <a href="https://ird.gov.np/" target="_blank" rel="noreferrer">
          IRD Nepal
        </a>{' '}
        or with a licensed tax professional before you act. Keep Milan Nursery
        PAN and Milan Flora Nursery VAT books separate.
      </footer>
    </div>
  )
}
