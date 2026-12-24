import { useEffect, useLayoutEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes, useLocation, useMatch, useParams } from 'react-router-dom'
import type { Filters } from './catalog/api'
import { CatalogPage } from './catalog/CatalogPage'
import { RecommendationsPage } from './catalog/RecommendationsPage'
import { ProductPage } from './catalog/ProductPage'
import { useRequest } from './catalog/useRequest'
import { CartDrawer } from './cart/CartDrawer'
import { CartPage } from './cart/CartPage'
import { SharedSelectionPage } from './cart/SharedSelectionPage'
import { readCart, saveCart, type CartLine } from './cart/cartStorage'
import './styles.css'

function ProductRoute({ add, catalogHref, catalogFrom }: {
  add: (line: CartLine) => string; catalogHref: string; catalogFrom?: string
}) {
  const { productId } = useParams()
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [productId])
  return <ProductPage key={productId} add={add} catalogHref={catalogHref} catalogFrom={catalogFrom} />
}

function App() {
  const { state, pathname } = useLocation()
  const productRoute = useMatch('/prendas/:productId')
  const cartRoute = useMatch('/carrito')
  const recommendationHref = typeof state?.recommendationHref === 'string' &&
    state.recommendationHref.startsWith('/recomendaciones?') ? state.recommendationHref : undefined
  const catalogHref = recommendationHref ?? '/' + (typeof state?.catalog === 'string' && state.catalog.startsWith('?') ? state.catalog : '')
  const catalogFrom = typeof state?.catalogKey === 'string' ? state.catalogKey : undefined
  const [cart, setCart] = useState(readCart)
  const [lastAddedVariantId, setLastAddedVariantId] = useState<number>()
  const [drawer, setDrawer] = useState<{ pathname: string; message: string }>()
  const cartQuantity = cart.reduce((sum, line) => sum + line.quantity, 0)
  const { data: filters } = useRequest<Filters>('/filters')
  useEffect(() => saveCart(cart), [cart])
  useEffect(() => setDrawer(undefined), [pathname])

  function add(line: CartLine) {
    const existing = cart.find(item => item.variantId === line.variantId)
    const quantity = (existing?.quantity ?? 0) + line.quantity
    if (quantity > line.maxQuantity) return 'La cantidad supera las existencias disponibles.'
    if (!existing && cart.length >= 30) return 'El carrito admite hasta 30 variantes.'
    setCart(existing ? cart.map(item => item.variantId === line.variantId ? { ...line, quantity } : item) : [...cart, line])
    setLastAddedVariantId(line.variantId)
    return 'Prenda agregada al carrito.'
  }

  function addAndShowCart(line: CartLine) {
    const message = add(line)
    setDrawer({ pathname, message })
    return message
  }

  function changeQuantity(id: number, quantity: number, maxQuantity: number) {
    setCart(current => current.map(line => line.variantId === id ? { ...line, quantity, maxQuantity } : line))
  }

  return <>
    <header className="masthead">
      {(cartRoute || productRoute) && <Link className="mobile-catalog-back button"
        to={productRoute ? catalogHref : '/'} state={productRoute ? { catalogFrom } : undefined} aria-label="Volver al catálogo">
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M19 12H5m7 7-7-7 7-7" />
        </svg>
      </Link>}
      <Link className="brand-name" to="/">Pretty Woman Boutique</Link>
      <Link className="button primary cart-link" to="/carrito"
        aria-label={`Carrito, ${cartQuantity} ${cartQuantity === 1 ? 'prenda' : 'prendas'}`}>
        <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 3h3l3 12h11l3-8H6" />
          <circle cx="9" cy="20" r="1" />
          <circle cx="18" cy="20" r="1" />
        </svg>
        <span aria-hidden="true">{cartQuantity}</span>
      </Link>
    </header>
    <main>
      <Routes>
        <Route path="/" element={<CatalogPage filters={filters} add={addAndShowCart} />} />
        <Route path="/prendas/:productId" element={<ProductRoute add={addAndShowCart} catalogHref={catalogHref} catalogFrom={catalogFrom} />} />
        <Route path="/recomendaciones" element={<RecommendationsPage add={addAndShowCart} />} />
        <Route path="/carrito" element={<CartPage lines={cart} clear={() => setCart([])}
          change={changeQuantity}
          remove={id => setCart(current => current.filter(line => line.variantId !== id))} />} />
        <Route path="/selecciones/:id" element={<SharedSelectionPage />} />
        <Route path="*" element={<><h1>Página no encontrada</h1><Link to="/">Ir al catálogo</Link></>} />
      </Routes>
    </main>
    {drawer?.pathname === pathname && <CartDrawer lines={cart} message={drawer.message} lastAddedVariantId={lastAddedVariantId}
      change={changeQuantity} catalogHref={pathname === '/' || pathname === '/recomendaciones' ? undefined : catalogHref} catalogFrom={catalogFrom} close={() => setDrawer(undefined)} />}
  </>
}

createRoot(document.getElementById('root')!).render(<BrowserRouter useTransitions={false}><App /></BrowserRouter>)
