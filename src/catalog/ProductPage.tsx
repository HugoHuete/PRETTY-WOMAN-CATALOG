import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ApiError, type Detail } from './api'
import { useRequest } from './useRequest'
import { CartIcon } from './ProductActionIcons'
import { Price } from './Price'
import { ContactActions } from './ContactActions'
import { productInquiryMessage, shareUrl } from './contactLinks'
import type { CartLine } from '../cart/cartStorage'

export function ProductPage({ add, catalogHref, catalogFrom }: {
  add: (line: CartLine) => void; catalogHref: string; catalogFrom?: string
}) {
  const { productId } = useParams()
  const [params] = useSearchParams()
  const linkedPresentation = Number(params.get('presentacion'))
  const onlyPresentation = params.get('soloPresentacion') === 'true'
  const { data, error } = useRequest<Detail>('/products/' + encodeURIComponent(productId ?? ''))
  const [colorId, setColorId] = useState<number>()
  const [sizeId, setSizeId] = useState<number>()
  const [photo, setPhoto] = useState(0)
  const variants = (data?.variants ?? []).filter(item => !onlyPresentation || item.presentationId === linkedPresentation)
  const available = variants.filter(item => item.maxQuantity > 0)
  const colors = new Map(available.map(item => [item.presentationId, item.presentation]))
  const sizes = new Map(variants.filter(item => colors.has(item.presentationId)).map(item => [item.sizeId, item.size]))
  const images = data?.images ?? []
  const coverColor = images.find(image => image.presentationId !== null && colors.has(image.presentationId))?.presentationId
  const selectedColorId = colorId ?? (colors.has(linkedPresentation) ? linkedPresentation : coverColor ?? available[0]?.presentationId)
  const prices = available.filter(item => item.presentationId === selectedColorId)
  const availableSizes = new Set(prices.map(item => item.sizeId))
  const selectedSizeId = sizeId ?? (availableSizes.size === 1 ? prices[0].sizeId : undefined)
  const variant = prices.find(item => item.sizeId === selectedSizeId)
  const colorPictures = images.filter(image => image.presentationId !== null && image.presentationId === selectedColorId)
  const pictures = colorPictures.length && colors.size > 1
    ? colorPictures : images.filter(image => image.presentationId === null || image.presentationId === selectedColorId)
  const selectedPhoto = pictures[photo]
  const cheapest = [...prices].sort((a, b) => a.finalPrice - b.finalPrice)[0]
  const productUrl = data ? shareUrl('prendas', data.id) : ''
  const inquiry = data && <ContactActions url={productUrl} message={productInquiryMessage(data.code, variant)} />

  function selectColor(id: number) {
    setColorId(id)
    if (!available.some(item => item.presentationId === id && item.sizeId === sizeId)) setSizeId(undefined)
    setPhoto(0)
  }

  return <>
    <Link className="back product-back" to={catalogHref} state={{ catalogFrom }}>← {catalogHref.startsWith('/recomendaciones?') ? 'Volver a la selección' : 'Volver al catálogo'}</Link>
    {error ? <p role="alert">{error instanceof ApiError && error.status === 404 ? 'No encontramos esta prenda.' : 'No pudimos cargar esta prenda.'}</p>
      : !data ? <p role="status">Cargando prenda…</p> : <div className="product-detail">
        <section className="product-gallery" aria-label="Fotos de la prenda">
          {selectedPhoto ? <img className="detail-photo" src={selectedPhoto.url} alt={data.name} />
            : <div className="no-photo">{selectedColorId !== undefined && colors.size > 1 ? 'Sin foto de este color' : 'Sin foto'}</div>}
          {pictures.length > 1 && <div className="thumbnails">{pictures.map((image, index) =>
            <button key={index} aria-label={'Ver foto ' + (index + 1)} aria-pressed={photo === index} onClick={() => setPhoto(index)}>
              <img src={image.url} alt="" />
            </button>)}</div>}
        </section>
        <section className="product-info">
          <h1>{data.name}</h1>
          <p className="product-code muted">Código {data.code}</p>
          {available.length === 0 ? <><p className="notice">Agotada</p>{inquiry}</> : <>
            {(variant || cheapest) && <Price original={(variant ?? cheapest).originalPrice}
              final={(variant ?? cheapest).finalPrice}
              range={!variant && prices.some(item => item.finalPrice !== cheapest.finalPrice)} />}
            <form className="variant-form" onSubmit={event => {
              event.preventDefault()
              if (!variant) return
              add({ variantId: variant.id, productId: data.id, name: data.name, size: variant.size,
                code: data.code, imageUrl: pictures.find(image => image.presentationId === variant.presentationId)?.url ?? pictures[0]?.url ?? null,
                presentation: variant.presentation, quantity: 1, unitPrice: variant.finalPrice, maxQuantity: variant.maxQuantity })
            }}>
              {(colors.size > 1 || [...colors.values()].some(Boolean)) && <fieldset className="variant-options">
                <legend>Color</legend>
                {[...colors].map(([id, color]) => <button key={id} type="button"
                  aria-pressed={id === selectedColorId}
                  onClick={() => selectColor(id)}>{color || 'Sin color especificado'}</button>)}
              </fieldset>}
              <fieldset className="variant-options">
                <legend>Talla</legend>
                {[...sizes].map(([id, size]) => <button key={id} type="button"
                  aria-pressed={id === selectedSizeId} disabled={!availableSizes.has(id)} onClick={() => {
                    setSizeId(id)
                  }}>{size}</button>)}
              </fieldset>
              {inquiry}
              <button type="submit" className="product-cart-action" disabled={!variant} aria-haspopup="dialog">
                <CartIcon />
                Agregar al carrito
              </button>
            </form>
          </>}
        </section>
      </div>}
  </>
}
