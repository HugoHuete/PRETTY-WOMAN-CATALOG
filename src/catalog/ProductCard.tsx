import { CartIcon, WhatsAppIcon } from './ProductActionIcons'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import type { CartLine } from '../cart/cartStorage'
import type { Product } from './api'
import { DiscountBadge, Price } from './Price'
import { QuickAdd } from './QuickAdd'
import { productInquiryMessage, shareUrl, whatsAppUrl } from './contactLinks'

export function ProductCard({ product, catalog, add, sizeIds, onSale, onOpen, presentationId, recommendation = false }: {
  recommendation?: boolean; presentationId?: number; product: Product; catalog: string; add: (line: CartLine) => string; sizeIds: string[]; onSale: boolean; onOpen?: () => void
}) {
  const { key: catalogKey, pathname, search } = useLocation()
  const [quickAddOpen, setQuickAddOpen] = useState(false)
  const [colorId, setColorId] = useState<number>()
  const [previewIndex, setPreviewIndex] = useState<number>()
  const colors = product.colors ?? []
  const namedColors = colors.filter((option): option is typeof option & { name: string } => option.name !== null)
  const pictures = colors.filter(option => option.imageUrl)
  const cover = product.imageUrl ? pictures.find(option => option.imageUrl === product.imageUrl) : undefined
  const selected = colors.find(option => option.id === colorId) ?? colors.find(option => option.id === presentationId) ?? cover
  const preview = previewIndex === undefined ? undefined : pictures[previewIndex]
  const color = preview ?? selected
  const photo = presentationId === undefined && color ? color.imageUrl : product.imageUrl
  const availableSizes = color?.sizes ?? (colors.length <= 1 ? product.sizes : [])
  const previewing = previewIndex !== undefined

  useEffect(() => {
    if (!previewing || pictures.length < 2) return
    const timer = window.setInterval(() => {
      setPreviewIndex(index => index === undefined ? undefined : (index + 1) % pictures.length)
    }, 1100)
    return () => window.clearInterval(timer)
  }, [previewing, pictures.length])

  return <article className="product-card">
    <Link to={'/prendas/' + product.id + (presentationId === undefined ? '' : '?presentacion=' + presentationId + (recommendation ? '&soloPresentacion=true' : ''))}
      state={recommendation ? { recommendationHref: pathname + search } : { catalog, catalogKey }} onClick={event => {
      if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey) onOpen?.()
    }}>
      <div className="card-photo" onPointerEnter={event => {
        if (event.pointerType !== 'mouse' || pictures.length < 2 ||
          window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        const current = pictures.findIndex(option => option.id === selected?.id)
        setPreviewIndex((current + 1) % pictures.length)
      }} onPointerLeave={() => setPreviewIndex(undefined)} onPointerCancel={() => setPreviewIndex(undefined)}>
        {photo ? <img src={photo} alt={[product.name, color?.name].filter(Boolean).join(' · ')} loading="lazy" />
          : <div className="no-photo">{color ? 'Sin foto de este color' : 'Sin foto'}</div>}
        <DiscountBadge original={product.originalPrice} final={product.finalPrice} />
      </div>
      <h2>Código {product.code}</h2>
    </Link>
    <Price original={product.originalPrice} final={product.finalPrice} range={product.hasPriceRange} />
    {availableSizes.length > 0 && <small>{availableSizes.join(' · ')}</small>}
    {recommendation && color?.name && <small>{color.name}</small>}
    {!recommendation && namedColors.length > 0 && <>
      <div className="card-colors" role="group" aria-label={`Colores del código ${product.code}`}>
        {namedColors.map(option => {
          const name = option.name
          const hex = option.hexCode && /^#[0-9a-f]{6}$/i.test(option.hexCode) ? option.hexCode : undefined
          return <button key={option.id} type="button" aria-pressed={option.id === color?.id}
            className={hex ? 'color-swatch' : undefined} aria-label={name} title={name}
            onClick={() => setColorId(option.id)}>
            {hex ? <span aria-hidden="true" style={{ backgroundColor: hex }} /> : name}
          </button>
        })}
      </div>
    </>}
    <div className="card-actions">
      <a className="button primary card-share"
        href={whatsAppUrl(productInquiryMessage(product.code) + ' ' + shareUrl('prendas', product.id))}
        target="_blank" rel="noreferrer" title="Consultar por WhatsApp"
        aria-label={`Consultar por WhatsApp: código ${product.code}`}>
        <WhatsAppIcon />
      </a>
      <button className="card-add" type="button" aria-haspopup="dialog"
        aria-label={`Agregar al carrito: código ${product.code}`} title="Agregar al carrito" onClick={() => setQuickAddOpen(true)}>
        <CartIcon />
      </button>
    </div>
    {quickAddOpen && <QuickAdd productId={product.id} code={product.code} colorId={selected?.id} onlyColor={recommendation}
      sizeIds={sizeIds} onSale={onSale} add={add} close={() => setQuickAddOpen(false)} />}
  </article>
}
