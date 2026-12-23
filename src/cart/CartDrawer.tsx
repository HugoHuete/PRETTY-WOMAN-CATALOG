import { useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { money } from '../catalog/contactLinks'
import type { CartLine } from './cartStorage'

export function CartDrawer({ lines, message, change, close, catalogHref, catalogFrom, lastAddedVariantId }: {
  lines: CartLine[]
  message: string
  catalogHref?: string
  catalogFrom?: string
  lastAddedVariantId?: number
  change: (id: number, quantity: number, maxQuantity: number) => void
  close: () => void
}) {
  const opener = useRef<HTMLElement | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const latestLine = lines.find(line => line.variantId === lastAddedVariantId)
  const previewLines = latestLine ? [latestLine, ...lines.filter(line => line !== latestLine)] : lines
  const total = lines.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0)

  useLayoutEffect(() => {
    const panel = dialog.current
    opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    panel?.show()
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) panel?.close()
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [])

  return <dialog ref={dialog} className="cart-drawer" aria-labelledby="cart-drawer-title" onClose={() => {
    if (document.activeElement === document.body || dialog.current?.contains(document.activeElement)) {
      opener.current?.focus({ preventScroll: true })
    }
    close()
  }}>
    <div className="drawer-content">
      <header className="drawer-header">
        <h2 id="cart-drawer-title">Vista rápida del carrito</h2>
        <button type="button" className="drawer-close" aria-label="Cerrar carrito"
          onClick={() => dialog.current?.close()}><span aria-hidden="true">×</span></button>
      </header>
      <div className="drawer-body">
        <p className="cart-drawer-message" role="status">{message}</p>
        {lines.length ? <ul className="cart-drawer-items">
          {previewLines.map(line => {
            const variant = [`Talla ${line.size}`, line.presentation].filter(Boolean).join(' · ')
            const label = `${line.name}, ${variant}`
            return <li key={line.variantId}>
              {line.imageUrl && <img src={line.imageUrl} alt="" />}
              <div className="cart-drawer-item-info">
                <strong>{line.name}</strong>
                <small>{variant}</small>
                <div className="cart-drawer-item-controls">
                  <div className="cart-drawer-stepper" role="group" aria-label={`Cantidad de ${label}`}>
                    <button type="button" aria-label={`Disminuir cantidad de ${label}`}
                      disabled={line.quantity <= 1}
                      onClick={() => change(line.variantId, line.quantity - 1, line.maxQuantity)}>−</button>
                    <output aria-live="polite">{line.quantity}</output>
                    <button type="button" aria-label={`Aumentar cantidad de ${label}`}
                      disabled={line.quantity >= line.maxQuantity}
                      onClick={() => change(line.variantId, line.quantity + 1, line.maxQuantity)}>+</button>
                  </div>
                  <strong>{money(line.quantity * line.unitPrice)}</strong>
                </div>
              </div>
            </li>
          })}
        </ul> : <p>Tu carrito está vacío.</p>}
      </div>
      <footer className="drawer-actions cart-drawer-footer">
        <div><span>Total estimado</span><strong>{money(total)}</strong></div>
        <nav aria-label="Opciones del carrito">
          {catalogHref ? <Link className="button" to={catalogHref} state={{ catalogFrom }}
            onClick={() => dialog.current?.close()}>Seguir explorando</Link>
            : <button type="button" className="button" onClick={() => dialog.current?.close()}>Seguir explorando</button>}
          <Link className="button primary" to="/carrito" onClick={() => dialog.current?.close()}>Ver carrito</Link>
        </nav>
      </footer>
    </div>
  </dialog>
}
