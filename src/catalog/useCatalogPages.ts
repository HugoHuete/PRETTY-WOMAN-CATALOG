import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { request, type Page, type Product } from './api'

function initialResults(query: string) {
  const page = Number(new URLSearchParams(query).get('page'))
  return { query, data: undefined as Page | undefined, pending: Number.isSafeInteger(page) && page > 0 ? page : 1, failed: false }
}

type Snapshot = { query: string; data: Page; top: number }
const snapshots = new Map<string, Snapshot>()

export function useCatalogPages(query: string) {
  const { key, state } = useLocation()
  const navigationType = useNavigationType()
  function restore() {
    const saved = snapshots.get(key) ??
      (typeof state?.catalogFrom === 'string' ? snapshots.get(state.catalogFrom) : undefined)
    return saved?.query === query ? saved : undefined
  }

  const [results, setResults] = useState(() => {
    const restored = restore()
    return { ...initialResults(query), key, top: restored?.top ?? 0,
      ...(restored && { data: restored.data, pending: 0 }) }
  })
  const more = useRef<HTMLDivElement>(null)
  const { data, pending, failed } = results
  const hasMore = Boolean(data && data.page * data.pageSize < data.totalCount)

  useLayoutEffect(() => {
    if (results.key === key) {
      window.scrollTo(0, results.top)
      return
    }

    const restored = navigationType === 'POP' ? restore() : undefined
    setResults({ ...initialResults(query), key, top: restored?.top ?? 0,
      ...(restored && { data: restored.data, pending: 0 }) })
  }, [key, results.key])

  useEffect(() => {
    if (!pending || results.key !== key) return
    const controller = new AbortController()
    const params = new URLSearchParams(query)
    params.set('page', String(pending))
    const init = { signal: controller.signal }
    const collection = params.get('collection') === 'new'
    params.delete('collection')
    const response = collection
      ? request<Product[]>('/new-collection?' + params, init).then(items => ({
        items, totalCount: items.length, page: 1, pageSize: Math.max(1, items.length),
      }))
      : request<Page>('/products?' + params, init)
    response.then(page => {
      if (controller.signal.aborted) return
      if (collection) {
        setResults(current => ({ ...current, data: page, pending: 0, failed: false }))
        return
      }
      const items = new Map(data?.items.map(product => [product.id, product]))
      for (const product of page.items) items.set(product.id, product)
      setResults(current => ({ ...current, data: { ...page, items: [...items.values()] }, pending: 0, failed: false }))
    }).catch(() => {
      if (!controller.signal.aborted) setResults(current => ({ ...current, pending: 0, failed: true }))
    })
    return () => controller.abort()
  }, [key, query, results.key, pending, data])

  function loadMore() {
    setResults(current => {
      if (current.key !== key || current.pending) return current
      const page = current.data
      if (!page) return { ...current, ...initialResults(query) }
      if (page.page * page.pageSize >= page.totalCount) return current
      return { ...current, pending: page.page + 1, failed: false }
    })
  }

  useEffect(() => {
    const target = more.current
    if (!target || !hasMore || pending || failed || !window.IntersectionObserver) return
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) loadMore()
    }, { rootMargin: '320px 0px' })
    observer.observe(target)
    return () => observer.disconnect()
  }, [key, hasMore, pending, failed])

  return {
    data, failed, pending, hasMore, more, loadMore,
    rememberPosition() {
      if (data) snapshots.set(key, { query, data, top: window.scrollY })
    },
  }
}
