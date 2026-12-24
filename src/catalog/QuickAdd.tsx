import { useEffect, useRef, useState } from 'react'
import type { CartLine } from '../cart/cartStorage'
import type { Detail } from './api'
import { CartIcon } from './ProductActionIcons'
import { Price } from './Price'
import { useRequest } from './useRequest'

export function QuickAdd({ productId, code, colorId, onlyColor = false, sizeIds, onSale, add, close }: {
  productId: number
  code: number
  colorId?: number
  onlyColor?: boolean
  sizeIds: string[]
  onSale: boolean
  add: (line: CartLine) => string
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const { data, error } = useRequest<Detail>('/products/' + productId)
  const [selectedColor, setSelectedColor] = useState<number>()
  const [selectedSize, setSelectedSize] = useState<number>()
  const variants = data?.variants.filter(item => item.maxQuantity > 0 &&
    (!onlyColor || item.presentationId === colorId) &&
    (!sizeIds.length || sizeIds.includes(String(item.sizeId))) &&
    (!onSale || item.finalPrice < item.originalPrice)) ?? []
  const colors = new Map(variants.map(item => [item.presentationId, item.presentation]))
  const showColor = colors.size > 1 || [...colors.values()].some(Boolean)
  const currentColor = selectedColor ?? (colorId !== undefined && colors.has(colorId) ? colorId
    : variants[0]?.presentationId)
  const colorVariants = variants.filter(item => currentColor === undefined || item.presentationId === currentColor)
  const sizes = new Map(colorVariants.map(item => [item.sizeId, item.size]))
  const currentSize = selectedSize ?? (sizes.size === 1 ? colorVariants[0].sizeId : undefined)
  const variant = colorVariants.find(item => item.presentationId === currentColor && item.sizeId === currentSize)
  const photo = data?.images.find(image => image.presentationId === currentColor) ??
    data?.images.find(image => image.presentationId === null)

  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  return <dialog ref={dialog} className="quick-add" aria-labelledby="quick-add-title" onClose={close}>
    <div className="quick-add-header">
      {photo && <img className="quick-add-photo" src={photo.url} alt="" />}
      <div className="quick-add-heading">
        <h2 id="quick-add-title">{data?.name ?? `Código ${code}`}</h2>
        {data && <small>Código {code}</small>}
      </div>
      <button className="quick-add-close" type="button" aria-label="Cerrar" onClick={() => dialog.current?.close()}>
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20"
          fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <path d="m5 5 10 10M15 5 5 15" />
        </svg>
      </button>
    </div>
    {error ? <p role="alert">No pudimos cargar las opciones de esta prenda.</p>
      : !data ? <p role="status">Cargando opciones…</p>
      : !variants.length ? <p role="status">No hay opciones disponibles para esta prenda con los filtros actuales.</p>
      : <form className="variant-form" onSubmit={event => {
        event.preventDefault()
        if (!variant) return
        dialog.current?.close()
        add({
          variantId: variant.id, productId: data.id, name: data.name, code: data.code,
          size: variant.size, presentation: variant.presentation, quantity: 1,
          imageUrl: photo?.url ?? null,
          unitPrice: variant.finalPrice, maxQuantity: variant.maxQuantity,
        })
      }}>
        <div className="quick-add-options">
          {showColor && <div className="quick-add-field">
            <label htmlFor="quick-add-color">Color</label>
            <select id="quick-add-color" value={currentColor ?? ''} onChange={event => {
              const id = Number(event.target.value)
              setSelectedColor(id)
              const hasSize = variants.some(item => item.presentationId === id && item.sizeId === currentSize)
              setSelectedSize(hasSize ? currentSize : undefined)
            }} required>
              <option value="" disabled>Elige un color</option>
              {[...colors].map(([id, color]) => <option key={id} value={id}>
                {color || 'Sin color especificado'}
              </option>)}
            </select>
          </div>}
          <div className="quick-add-field">
            <label htmlFor="quick-add-size">Talla</label>
            <select id="quick-add-size" value={currentSize ?? ''} onChange={event => setSelectedSize(Number(event.target.value))} required>
              <option value="" disabled>Elige una talla</option>
              {[...sizes].map(([id, size]) => <option key={id} value={id}>{size}</option>)}
            </select>
          </div>
        </div>
        <div className="quick-add-confirm">
          {variant && <Price original={variant.originalPrice} final={variant.finalPrice} />}
          <button type="submit" className="primary" disabled={!variant}>
            <CartIcon />
            Agregar al carrito
          </button>
        </div>
      </form>}
  </dialog>
}
