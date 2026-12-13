import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from '../navigation';
import { SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react';
import type { FrameShape, Gender, Product } from '../types/product';
import { fetchProducts } from '../utils/api';
import { ProductCard } from '../components/product/ProductCard';
import { FilterSidebar } from '../components/product/FilterSidebar';
import { TryOnModal } from '../components/tryon/TryOnModal';
import { useModalFocus } from '../hooks/useModalFocus';

const PAGE_SIZE = 12;

export function Shop() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get('q') ?? '';
  const shapes = useMemo(() => searchParams.getAll('shape').filter(s => ['round','square','rectangle','cat-eye','aviator','oval','geometric','rimless'].includes(s)) as FrameShape[], [searchParams]);
  const genders = useMemo(() => searchParams.getAll('gender').filter(s => ['women','men','unisex'].includes(s)) as Gender[], [searchParams]);
  const maxPrice = Math.max(10000, Math.min(20000, Number(searchParams.get('maxPrice')) || 20000));
  const sortValue = searchParams.get('sort') ?? 'featured';
  const sort = (['featured','price-asc','price-desc','rating'].includes(sortValue) ? sortValue : 'featured') as 'featured' | 'price-asc' | 'price-desc' | 'rating';
  const page = Math.max(1, Math.floor(Number(searchParams.get('page')) || 1));
  const updateParam = (key: string, values: string[], replace = false) => setSearchParams(prev => {
    const next = new URLSearchParams(prev);
    next.delete(key);
    values.filter(Boolean).forEach(value => next.append(key, value));
    if(key !== 'page') next.delete('page');
    return next;
  }, {replace});
  const setSearch = (value: string) => updateParam('q', [value], true);
  const setMaxPrice = (value: number) => updateParam('maxPrice', [String(value)], true);
  const setSort = (value: typeof sort) => updateParam('sort', [value]);
  const setPage = (value: number) => updateParam('page', [String(value)]);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const filterRef = useModalFocus(() => setMobileFiltersOpen(false), mobileFiltersOpen);

  const [items, setItems] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [tryOnProduct, setTryOnProduct] = useState<Product | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    fetchProducts({ search, shapes, genders, maxPrice, sort, page, pageSize: PAGE_SIZE }).then((res) => {
      if(cancelled) return;
      setItems(res.items);
      setTotal(res.total);
      setLoading(false);
    }).catch(() => { if(!cancelled) { setError(true); setLoading(false); } });
    return () => { cancelled = true; };
  }, [search, shapes, genders, maxPrice, sort, page, retry]);

  const toggleShape = (shape: FrameShape) => {
    updateParam('shape', shapes.includes(shape) ? shapes.filter(s => s !== shape) : [...shapes, shape]);
  };

  const toggleGender = (gender: Gender) => {
    updateParam('gender', genders.includes(gender) ? genders.filter(g => g !== gender) : [...genders, gender]);
  };

  const clearFilters = () => {
    setSearchParams(new URLSearchParams());
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const activeFilterCount = shapes.length + genders.length + (maxPrice < 20000 ? 1 : 0);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-4xl text-ink">Shop all frames</h1>
        <p className="text-sm text-ink-500">{loading ? 'Loading…' : `${total} frames`}</p>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, brand, or shape"
            className="w-full rounded-full border border-line bg-surface py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink-300 focus:outline-none focus:ring-2 focus:ring-accent-600/40"
            aria-label="Search frames" />
          
        </div>
        <div className="flex items-center gap-2">
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as typeof sort)}
            className="rounded-full border border-line bg-surface px-4 py-2.5 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-accent-600/40"
            aria-label="Sort by">
            
            <option value="featured">Featured</option>
            <option value="rating">Top rated</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
          </select>
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="flex items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink lg:hidden">
            
            <SlidersHorizontalIcon className="h-4 w-4" />
            Filters {activeFilterCount > 0 && `(${activeFilterCount})`}
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[220px_1fr]">
        <aside className="hidden lg:block">
          <FilterSidebar
            selectedShapes={shapes}
            onToggleShape={toggleShape}
            selectedGenders={genders}
            onToggleGender={toggleGender}
            maxPrice={maxPrice}
            onMaxPriceChange={setMaxPrice}
            onClear={clearFilters} />
          
        </aside>

        <div>
          {error ? <div role="alert" className="rounded-xl border border-error p-6">Could not load frames. <button onClick={() => setRetry(r => r + 1)} className="underline">Try again</button></div> : loading ?
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) =>
            <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-line bg-surface">
                  <div className="aspect-square w-full bg-ink/5" />
                  <div className="space-y-2 p-4">
                    <div className="h-3 w-1/2 rounded bg-ink/5" />
                    <div className="h-3 w-3/4 rounded bg-ink/5" />
                  </div>
                </div>
            )}
            </div> :
          items.length === 0 ?
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line py-20 text-center">
              <p className="text-sm font-medium text-ink">No frames match those filters</p>
              <button onClick={clearFilters} className="mt-2 text-sm font-medium text-accent-600 hover:underline">
                Clear filters
              </button>
            </div> :

          <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 xl:grid-cols-4">
              {items.map((p) =>
            <ProductCard key={p.id} product={p} onTryOn={() => setTryOnProduct(p)} />
            )}
            </div>
          }

          {totalPages > 1 && !loading &&
          <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: totalPages }).map((_, i) =>
            <button
              key={i}
              onClick={() => setPage(i + 1)}
              className={`h-9 w-9 rounded-full text-sm font-medium transition-colors duration-150 ${
              page === i + 1 ? 'bg-ink text-white' : 'text-ink-500 hover:bg-ink/5'}`
              }
              aria-current={page === i + 1 ? 'page' : undefined}>
              
                  {i + 1}
                </button>
            )}
            </div>
          }
        </div>
      </div>

      {mobileFiltersOpen &&
      <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-ink/40" onClick={() => setMobileFiltersOpen(false)} />
          <div ref={filterRef} role="dialog" aria-modal="true" aria-label="Filter frames" tabIndex={-1} className="absolute bottom-0 right-0 top-0 w-[85%] max-w-sm overflow-y-auto bg-paper p-6 shadow-lift">
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-2xl text-ink">Filters</h2>
              <button onClick={() => setMobileFiltersOpen(false)} aria-label="Close filters">
                <XIcon className="h-5 w-5 text-ink" />
              </button>
            </div>
            <FilterSidebar
            selectedShapes={shapes}
            onToggleShape={toggleShape}
            selectedGenders={genders}
            onToggleGender={toggleGender}
            maxPrice={maxPrice}
            onMaxPriceChange={setMaxPrice}
            onClear={clearFilters} />
          
            <button
            onClick={() => setMobileFiltersOpen(false)}
            className="mt-8 w-full rounded-full bg-ink py-3 text-sm font-semibold text-white">
            
              Show {total} results
            </button>
          </div>
        </div>
      }

      {tryOnProduct && (
        <TryOnModal
          productId={tryOnProduct.id}
          productName={tryOnProduct.name}
          image={tryOnProduct.image}
          onClose={() => setTryOnProduct(null)}
        />
      )}
    </div>);

}
