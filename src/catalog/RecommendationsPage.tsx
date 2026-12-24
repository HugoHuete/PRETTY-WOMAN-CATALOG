import { Link, useSearchParams } from 'react-router-dom'
import type { CartLine } from '../cart/cartStorage'
import type { Product } from './api'
import { ProductCard } from './ProductCard'
import { useRequest } from './useRequest'

export function RecommendationsPage({ add }: { add: (line: CartLine) => string }) {
  const [params] = useSearchParams()
  const ids = (params.get('presentaciones') ?? '').split(',')
  if (ids.length > 60 || ids.some(id => !/^[1-9]\d{0,9}$/.test(id) || Number(id) > 2147483647) ||
      new Set(ids).size !== ids.length) {
    return <section className="recommendations"><h1>Enlace de selección inválido</h1><Link to="/">Ver catálogo</Link></section>
  }

  return <RecommendationsList ids={ids} add={add} />
}

function RecommendationsList({ ids, add }: { ids: string[]; add: (line: CartLine) => string }) {
  const query = new URLSearchParams(ids.map(id => ['presentationIds', id]))
  const { data, error } = useRequest<Product[]>('/recommendations?' + query)
  return <section className="recommendations">
    <header className="recommendations-heading">
      <h1>Prendas para ti</h1>
      <Link className="button recommendations-catalog-link" to="/">Ver todo el catálogo</Link>
    </header>
    {error ? <p role="alert">No pudimos cargar esta selección. Intenta recargar la página.</p>
      : !data ? <p role="status">Cargando prendas…</p>
      : data.length === 0 ? <p>Las prendas de esta selección ya no están disponibles.</p>
      : <div className="products">{data.map(product => {
        const presentationId = product.colors?.[0]?.id
        return <ProductCard key={presentationId} product={product} presentationId={presentationId}
          recommendation catalog="" add={add} sizeIds={[]} onSale={false} />
      })}</div>}
  </section>
}
