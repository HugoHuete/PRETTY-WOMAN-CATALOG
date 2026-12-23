import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { CartLine } from '../cart/cartStorage'
import type { Filters, Option } from './api'
import { DiscountAnnouncement } from './DiscountAnnouncement'
import { ProductCard } from './ProductCard'
import { useCatalogPages } from './useCatalogPages'

const filterKeys = { categoryId: 'categoryIds', subcategoryId: 'subcategoryIds', sizeId: 'sizeIds' } as const
type FilterKey = keyof typeof filterKeys

function searchKey(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()
}

function CheckOptions({ options, selected, toggle }: {
  options: Option[]; selected: string[]; toggle: (id: string) => void
}) {
  return options.map(option => <label key={option.id}>
    <input type="checkbox" checked={selected.includes(String(option.id))}
      onChange={() => toggle(String(option.id))} />
    {option.name}
  </label>)
}

export function CatalogPage({ filters, add }: {
  filters?: Filters; add: (line: CartLine) => string
}) {
  const [params, setParams] = useSearchParams()
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const filtersButton = useRef<HTMLButtonElement>(null)
  const sortSelect = useRef<HTMLSelectElement>(null)
  const closeMobileFilters = useCallback(() => setMobileFiltersOpen(false), [])
  const [categorySearch, setCategorySearch] = useState('')
  const [menuId, setMenuId] = useState<number>()
  const [showBackToTop, setShowBackToTop] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const navigation = useRef<HTMLElement>(null)
  const drawer = useRef<HTMLDialogElement>(null)
  const [isMobile, setIsMobile] = useState(() => window.matchMedia('(max-width: 700px)').matches)

  useEffect(() => {
    const update = () => setShowBackToTop(window.scrollY > 400)
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  useEffect(() => {
    const viewport = window.matchMedia('(max-width: 700px)')
    const update = () => setIsMobile(viewport.matches)
    viewport.addEventListener('change', update)
    update()
    return () => viewport.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    const panel = drawer.current
    if (!panel) {
      if (mobileFiltersOpen) closeMobileFilters()
      return
    }
    if (mobileFiltersOpen && !panel.open) panel.showModal()
    if (!mobileFiltersOpen && panel.open) {
      panel.close()
      filtersButton.current?.focus()
    }
  }, [isMobile, mobileFiltersOpen, closeMobileFilters])

  function selections(key: FilterKey) {
    const multiple = params.getAll(filterKeys[key])
    const single = params.get(key)
    return multiple.length ? multiple : single ? [single] : []
  }

  const categories = selections('categoryId')
  const requestedSubcategories = selections('subcategoryId')
  const matchAnyCategory = params.get('matchAnyCategory') === 'true'
  const wholeCategories = matchAnyCategory || !requestedSubcategories.length ? categories : []
  // Legacy URLs intersect category and subcategory filters.
  const subcategories = !matchAnyCategory && categories.length && requestedSubcategories.length
    ? (filters?.categories ?? []).filter(category => categories.includes(String(category.id)))
      .flatMap(category => category.subcategories.map(option => String(option.id)))
      .filter(id => requestedSubcategories.includes(id))
    : requestedSubcategories
  const sizes = selections('sizeId')
  const search = searchKey(categorySearch)
  const visibleCategories = filters?.categories.flatMap(category => {
    if (searchKey(category.name).includes(search)) return [{ category, visibleChildren: category.subcategories }]
    const visibleChildren = category.subcategories.filter(option => searchKey(option.name).includes(search))
    return visibleChildren.length ? [{ category, visibleChildren }] : []
  }) ?? []
  const sort = params.get('sort') ?? ''
  const sale = params.get('onSale') === 'true'
  const collection = params.get('collection') === 'new'
  const activeCategory = filters?.categories.find(option => categories.length === 1 && categories.includes(String(option.id)))
  const openCategory = filters?.categories.find(option => option.id === menuId)
  const { data, failed, pending, hasMore, more, loadMore, rememberPosition } = useCatalogPages(params.toString())
  const initialLoading = Boolean(pending && !data)
  const loadingMessage = initialLoading ? 'Cargando prendas…' : 'Cargando más prendas…'
  const resultsSection = useRef<HTMLElement>(null)
  const loadButton = useRef<HTMLButtonElement>(null)
  const [loadButtonFocused, setLoadButtonFocused] = useState(false)
  const previousData = useRef(data)
  useLayoutEffect(() => {
    const previous = previousData.current
    previousData.current = data
    if (!data || data === previous || document.activeElement !== loadButton.current) return

    const cards = resultsSection.current?.querySelectorAll<HTMLAnchorElement>('.product-card > a')
    const nextCard = cards?.[previous?.items.length ?? 0]
    if (nextCard) nextCard.focus()
    else if (!hasMore) resultsSection.current?.focus()
  }, [data, hasMore])


  function positionMenu() {
    if (!trigger.current || !navigation.current) return
    const left = trigger.current.getBoundingClientRect().left - navigation.current.getBoundingClientRect().left
    menu.current?.style.setProperty('--subcategory-anchor', `${left}px`)
  }

  useEffect(() => {
    if (menuId === undefined) return
    window.addEventListener('resize', positionMenu)
    return () => window.removeEventListener('resize', positionMenu)
  }, [menuId])

  function openMenu(button: HTMLButtonElement, id: number) {
    trigger.current = button
    positionMenu()
    setMenuId(id)
  }

  function update(values: Record<string, string>) {
    const next = new URLSearchParams(params)
    next.delete('page')
    for (const [key, value] of Object.entries(values)) {
      if (Object.hasOwn(filterKeys, key)) next.delete(filterKeys[key as FilterKey])
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }

  function toggle(key: FilterKey, id: string) {
    const selected = selections(key)
    const values = selected.includes(id) ? selected.filter(value => value !== id) : [...selected, id]
    const next = new URLSearchParams(params)
    next.delete('page')
    next.delete(key)
    next.delete(filterKeys[key])
    for (const value of values) next.append(filterKeys[key], value)
    setParams(next)
  }

  function toggleCategory(id: string, children: string[], child?: string) {
    const existingChildren = children.filter(value => subcategories.includes(value))
    const whole = wholeCategories.includes(id)
    const otherCategories = wholeCategories.filter(value => value !== id)
    const otherChildren = subcategories.filter(value => !children.includes(value))
    const selected = whole ? children : existingChildren
    const chosen = child === undefined ? [] : selected.includes(child)
      ? selected.filter(value => value !== child) : [...selected, child]
    const chooseWhole = child === undefined && !whole
    const next = new URLSearchParams(params)
    for (const key of ['page', 'categoryId', 'categoryIds', 'subcategoryId', 'subcategoryIds', 'matchAnyCategory']) next.delete(key)
    for (const value of otherCategories) next.append('categoryIds', value)
    if (chooseWhole) next.append('categoryIds', id)
    for (const value of [...otherChildren, ...(chooseWhole ? [] : chosen)]) next.append('subcategoryIds', value)
    if (next.has('categoryIds') && next.has('subcategoryIds')) next.set('matchAnyCategory', 'true')
    setParams(next)
  }

  function chooseCategory(id: number, subcategoryId = '') {
    trigger.current?.focus()
    setMenuId(undefined)
    update({ categoryId: String(id), subcategoryId, matchAnyCategory: '' })
  }

  function toggleCollection() {
    setMenuId(undefined)
    if (collection) {
      update({ collection: '' })
      return
    }

    setCategorySearch('')
    setParams({ collection: 'new' })
  }

  const activeFilters = [
    ...(filters?.categories ?? []).flatMap(category => {
      const id = String(category.id)
      const children = category.subcategories.map(option => String(option.id))
      if (wholeCategories.includes(id)) {
        return [{ key: 'category-' + id, name: category.name, remove: () => toggleCategory(id, children) }]
      }
      return category.subcategories.filter(option => subcategories.includes(String(option.id))).map(option => ({
        key: 'subcategory-' + option.id, name: option.name,
        remove: () => toggleCategory(id, children, String(option.id)),
      }))
    }),
    ...(filters?.sizes ?? []).filter(option => sizes.includes(String(option.id))).map(option => ({
      key: 'size-' + option.id, name: 'Talla ' + option.name, remove: () => toggle('sizeId', String(option.id)),
    })),
    ...(sale ? [{ key: 'sale', name: 'En descuento', remove: () => update({ onSale: '' }) }] : []),
    ...(collection ? [{ key: 'collection', name: 'Nueva colección', remove: toggleCollection }] : []),
  ]

  const filterOptions = <>
    {filters && <>
      <details className="filter-group">
        <summary>Categorías</summary>
        <input className="category-search" type="search" aria-label="Buscar categorías o subcategorías"
          placeholder="Buscar…" value={categorySearch} onChange={event => setCategorySearch(event.target.value)} />
        <div className="filter-options category-options">
          {!visibleCategories.length && <p role="status">No hay coincidencias.</p>}
          {visibleCategories.map(({ category: option, visibleChildren }) => {
            const id = String(option.id)
            const children = option.subcategories.map(item => String(item.id))
            const whole = wholeCategories.includes(id)
            const selected = whole ? children : subcategories
            const some = !whole && children.some(child => selected.includes(child))
            return <fieldset key={id}>
              <legend className="visually-hidden">{option.name}</legend>
              <label className="category-check">
                <input type="checkbox" checked={whole} ref={input => { if (input) input.indeterminate = some }}
                  onChange={() => toggleCategory(id, children)} />
                {option.name}
              </label>
              <div className="category-children">
                <CheckOptions options={visibleChildren} selected={selected}
                  toggle={child => toggleCategory(id, children, child)} />
              </div>
            </fieldset>
          })}
        </div>
      </details>
      <details className="filter-group" open={!isMobile}>
        <summary>Tallas{sizes.length > 0 && ` (${sizes.length})`}</summary>
        <div className="size-options">
          {filters.sizeGroups?.length ? filters.sizeGroups.map(group => <fieldset key={group.id}>
            <legend>{group.name}</legend>
            <div className="size-grid">
              <CheckOptions options={group.sizes} selected={sizes} toggle={id => toggle('sizeId', id)} />
            </div>
          </fieldset>) : <div className="size-grid">
            <CheckOptions options={filters.sizes} selected={sizes} toggle={id => toggle('sizeId', id)} />
          </div>}
        </div>
      </details>
    </>}
    {!isMobile && <>
      <button className="sale-filter" type="button" aria-pressed={sale}
        onClick={() => update({ onSale: sale ? '' : 'true' })}>Descuentos</button>
      <button className="sale-filter" type="button" aria-pressed={collection} onClick={toggleCollection}>
        Nueva colección
      </button>
    </>}
  </>
  const clearFilters = <button className="clear-filters" type="button" onClick={() => {
    setCategorySearch('')
    update({ categoryId: '', subcategoryId: '', sizeId: '', matchAnyCategory: '', onSale: '' })
  }}>Limpiar filtros</button>

  return <>
    <DiscountAnnouncement endDate={filters?.discountsEndDate} suppressed={sale || collection || mobileFiltersOpen}
      onView={() => update({ categoryId: '', subcategoryId: '', sizeId: '', matchAnyCategory: '', onSale: 'true' })} />
    <nav ref={navigation} className="category-navigation" aria-label="Categorías"
      onPointerLeave={event => {
        if (event.pointerType === 'mouse' && !menu.current?.contains(document.activeElement)) setMenuId(undefined)
      }} onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setMenuId(undefined)
      }} onKeyDown={event => {
        if (event.key !== 'Escape' || !openCategory) return
        trigger.current?.focus()
        setMenuId(undefined)
      }}>
      <div className="category-strip">
        <div className="categories" onScroll={positionMenu}>
          <button aria-pressed={!categories.length && !subcategories.length && !sale && !collection} onClick={() => {
            setMenuId(undefined)
            update({ categoryId: '', subcategoryId: '', matchAnyCategory: '', onSale: '', collection: '' })
          }}>Todo</button>
          {filters?.categories.map(option => <button key={option.id}
            aria-current={categories.includes(String(option.id)) ? 'true' : undefined}
            aria-expanded={menuId === option.id} aria-controls="catalog-subcategories"
            onPointerEnter={event => {
              if (event.pointerType !== 'mouse' || menu.current?.contains(document.activeElement)) return
              openMenu(event.currentTarget, option.id)
            }} onClick={event => {
              openMenu(event.currentTarget, option.id)
              if (event.detail === 0) requestAnimationFrame(() => menu.current?.querySelector<HTMLButtonElement>('.subcategory-all')?.focus())
            }}>{option.name}</button>)}
          <button className="sale-link" aria-pressed={sale} onClick={() => {
            setMenuId(undefined)
            update({ categoryId: '', subcategoryId: '', matchAnyCategory: '', onSale: sale ? '' : 'true', collection: '' })
          }}>En descuento</button>
          <button className="sale-link" aria-pressed={collection} onClick={toggleCollection}>Nueva colección</button>
        </div>
      </div>
      <div id="catalog-subcategories" className="subcategories" ref={menu} hidden={!openCategory}
        role="group" aria-label={openCategory ? `Subcategorías de ${openCategory.name}` : undefined}>
        {openCategory && <>
          <div className="subcategory-header">
            <button className="subcategory-all" aria-pressed={activeCategory?.id === openCategory.id && !subcategories.length}
              onClick={() => chooseCategory(openCategory.id)}>Ver todo <span aria-hidden="true">›</span></button>
            <button className="subcategory-close" type="button" aria-label="Cerrar subcategorías"
              onClick={() => {
                trigger.current?.focus()
                setMenuId(undefined)
              }}><span aria-hidden="true">×</span></button>
          </div>
          <div className="subcategory-options" key={openCategory.id}>
            {openCategory.subcategories.map(option => <button key={option.id}
              aria-pressed={subcategories.includes(String(option.id))}
              onClick={() => chooseCategory(openCategory.id, String(option.id))}>{option.name}</button>)}
          </div>
        </>}
      </div>
    </nav>
    <h1 ref={heading} tabIndex={-1} className="visually-hidden">{collection ? 'Nueva colección' : activeCategory?.name ?? 'Catálogo'}</h1>
    {isMobile && <dialog id="catalog-filters" ref={drawer} className="mobile-filter-drawer"
      aria-labelledby="mobile-filter-title" onCancel={event => {
        event.preventDefault()
        closeMobileFilters()
      }} onClick={event => {
        if (event.target === event.currentTarget) closeMobileFilters()
      }}>
      <div className="drawer-content">
        <div className="drawer-header">
          <h2 id="mobile-filter-title">Filtros</h2>
          <button className="drawer-close" type="button" aria-label="Cerrar filtros" onClick={closeMobileFilters}>
            <span aria-hidden="true">×</span>
          </button>
        </div>
        <div className="drawer-body">{filterOptions}</div>
        <div className="drawer-actions">
          {clearFilters}
          <button className="primary" type="button" onClick={closeMobileFilters}>Ver prendas</button>
        </div>
      </div>
    </dialog>}
    {isMobile && <div className="catalog-mobile-actions" role="group" aria-label="Explorar catálogo">
      <button ref={filtersButton} type="button" aria-expanded={mobileFiltersOpen}
        aria-controls="catalog-filters" aria-haspopup="dialog" onClick={() => setMobileFiltersOpen(true)}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 20 20" fill="none"
          stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
          <path d="M3 5h14M5.5 10h9M8 15h4" />
        </svg>
        Filtros
      </button>
      <button type="button" aria-pressed={collection} onClick={toggleCollection}>Nueva colección</button>
      <button type="button" aria-pressed={sale} onClick={() => update({
        categoryId: '', subcategoryId: '', matchAnyCategory: '', onSale: sale ? '' : 'true', collection: '',
      })}>Descuentos</button>
    </div>}
    <div className="catalog-layout">
      {!isMobile && <details className="filters" open>
        <summary>Filtros</summary>
        {filterOptions}
        {clearFilters}
      </details>}
      <div className="catalog-toolbar">
        <div className="sort">
          <span role="status">{data ? data.totalCount + (data.totalCount === 1 ? ' prenda' : ' prendas') : ''}</span>
          <label>Ordenar por <select ref={sortSelect} value={sort} onChange={event => update({ sort: event.target.value })}>
            <option value="">{collection ? "Orden de la colección" : "Más recientes"}</option><option value="priceAsc">Menor precio</option><option value="priceDesc">Mayor precio</option>
          </select></label>
        </div>
        {activeFilters.length > 0 && <div className="catalog-filter-chips" role="group" aria-label="Filtros activos">
          {activeFilters.map(filter => <button key={filter.key} type="button" aria-label={'Quitar filtro ' + filter.name}
            onClick={() => {
              sortSelect.current?.focus({ preventScroll: true })
              filter.remove()
            }}>
            {filter.name}<span aria-hidden="true">×</span>
          </button>)}
        </div>}
      </div>
      <section ref={resultsSection} tabIndex={-1} className="catalog-results" aria-label={collection ? "Nueva colección" : "Prendas"}>
        {data?.items.length ? <div className="products">{data.items.map(product => {
          const presentationId = collection ? product.colors?.[0]?.id : undefined
          return <ProductCard key={presentationId ?? product.id} product={product} presentationId={presentationId}
            catalog={'?' + params} add={add} sizeIds={sizes}
            onSale={sale} onOpen={rememberPosition} />
        })}</div> : data && <p>{collection ? 'No hay prendas de la nueva colección con estos filtros.' : 'No hay prendas con estos filtros.'}</p>}
        {initialLoading && !loadButtonFocused && <p className="catalog-loading" aria-hidden="true">{loadingMessage}</p>}
        {initialLoading && <div className="products catalog-skeleton" aria-hidden="true">
          {Array.from({ length: 8 }, (_, index) => <div key={index} className="product-card">
            <div className="skeleton-photo" />
            <div className="skeleton-code" />
            <div className="skeleton-price" />
            <div className="skeleton-sizes" />
            <div className="card-actions"><div /><div /></div>
          </div>)}
        </div>}
        <span className="visually-hidden" role="status">{pending ? loadingMessage : ''}</span>
        {(hasMore || pending || failed || loadButtonFocused) && <div className="catalog-load-more" ref={more}>
          {failed && <p role="alert">No pudimos cargar {data ? 'más prendas' : 'las prendas'}.</p>}
          {(!initialLoading || loadButtonFocused) && <button ref={loadButton} type="button"
            className={pending ? 'catalog-loading' : undefined}
            aria-disabled={Boolean(pending || (!hasMore && !failed))}
            onFocus={() => setLoadButtonFocused(true)} onBlur={() => setLoadButtonFocused(false)} onClick={loadMore}>
            {pending ? loadingMessage : failed ? 'Reintentar' : 'Cargar más'}
          </button>}
        </div>}
      </section>
    </div>
    {showBackToTop && <button className="catalog-back-to-top primary" type="button"
      aria-label="Volver al inicio" title="Volver al inicio" onClick={() => {
        heading.current?.focus({ preventScroll: true })
        const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reducedMotion ? 'instant' : 'smooth' })
      }}>
      <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 19V5m-6 6 6-6 6 6" />
      </svg>
    </button>}
  </>
}
