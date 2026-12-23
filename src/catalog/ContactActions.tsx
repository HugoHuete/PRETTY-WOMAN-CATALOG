import { useState } from 'react'
import { WhatsAppIcon } from './ProductActionIcons'
import { whatsAppUrl } from './contactLinks'

export function ContactActions({ url, message }: { url: string; message: string }) {
  const [feedback, setFeedback] = useState('')
  const [showManualCopy, setShowManualCopy] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setShowManualCopy(false)
      setFeedback('Enlace copiado.')
    } catch {
      setShowManualCopy(true)
      setFeedback('Selecciona el enlace para copiarlo.')
    }
  }

  async function share() {
    if (navigator.share) {
      try { await navigator.share({ url }) } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
      }
    } else await copy()
  }

  return <section className="contact" aria-label="Consultar o compartir esta prenda">
    <div className="actions">
      <a className="button primary product-inquiry" href={whatsAppUrl(message + ' ' + url)}
        target="_blank" rel="noreferrer">
        <WhatsAppIcon />
        Consultar por WhatsApp
      </a>
      <button type="button" aria-label="Compartir" title="Compartir" onClick={share}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="m8.6 10.6 6.8-4.2m-6.8 7 6.8 4.2" />
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="5" r="3" />
          <circle cx="18" cy="19" r="3" />
        </svg>
      </button>
      <button type="button" aria-label="Copiar enlace" title="Copiar enlace" onClick={copy}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 5V4H4v12h1" />
        </svg>
      </button>
    </div>
    <p className="product-feedback" role="status">{feedback}</p>
    {showManualCopy && <input className="share-url" aria-label="Enlace para compartir" value={url}
      readOnly onFocus={event => event.target.select()} />}
  </section>
}
