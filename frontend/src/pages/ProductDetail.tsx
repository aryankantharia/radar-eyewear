import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from '../navigation';
import { toast } from 'sonner';
import { StarIcon, GlassesIcon, CheckIcon, RulerIcon } from 'lucide-react';
import type { Product } from '../types/product';
import { fetchProductById, fetchProducts } from '../utils/api';
import { useCart } from '../contexts/CartContext';
import { useFaceProfile } from '../contexts/FaceProfileContext';
import { getFitRating } from '../utils/recommendationEngine';
import { FitBadge } from '../components/product/FitBadge';
import { ProductCard } from '../components/product/ProductCard';
import { TryOnModal } from '../components/tryon/TryOnModal';
import { formatInr } from '../utils/currency';

export function ProductDetail() {
  const { id } = useParams<{id: string;}>();
  const navigate = useNavigate();
  const { addLine } = useCart();
  const { profile } = useFaceProfile();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [variantId, setVariantId] = useState<string>('');
  const [lensId, setLensId] = useState<string>('standard');
  const [quantity, setQuantity] = useState(1);
  const [tryOnOpen, setTryOnOpen] = useState(false);
  const [related, setRelated] = useState<Product[]>([]);
  const [error,setError] = useState<string | null>(null);
  const [retry,setRetry] = useState(0);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    setRelated([]);
    setQuantity(1);
    setTryOnOpen(false);
    fetchProductById(id).then((p) => {
      if(cancelled) return;
      if (!p) {
        setProduct(null);
        setLoading(false);
        return;
      }
      setProduct(p);
      setVariantId(p.variants[0].id);
      setLensId('standard');
      setLoading(false);
      fetchProducts({ shapes: [p.shape], pageSize: 5 }).then((res) => {
        if(!cancelled) setRelated(res.items.filter((item) => item.id !== p.id).slice(0, 4));
      }).catch(()=>{if(!cancelled) setRelated([]);});
    }).catch((e:Error)=>{if(!cancelled){setError(e.message);setLoading(false);}});
    window.scrollTo(0, 0);
    return () => {cancelled = true;};
  }, [id,retry]);

  if(error) return <div role="alert" className="mx-auto max-w-lg px-4 py-24 text-center"><p>{error}</p><button onClick={()=>setRetry(v=>v+1)} className="mt-4 rounded-full border border-line px-5 py-3">Retry</button></div>;

  if (loading) {
    return <div className="mx-auto max-w-7xl px-4 py-24 text-center text-sm text-ink-500">Loading frame…</div>;
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="font-display text-2xl text-ink">Frame not found</h1>
        <Link to="/shop" className="mt-3 inline-block text-sm font-medium text-accent-600 hover:underline">
          Back to shop
        </Link>
      </div>);

  }

  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
  const lens = product.lensOptions.find((l) => l.id === lensId) ?? product.lensOptions[0];
  const totalPrice = product.price + lens.priceModifier;
  const fitRating = profile ? getFitRating(product.frameWidthMm, profile.measurements.faceWidthMm) : null;

  const handleAddToCart = () => {
    if((variant.stock ?? 0) < quantity) {toast.error('Not enough stock for this colour. Choose a lower quantity or another colour.');return;}
    addLine({
      productId: product.id,
      productName: product.name,
      brand: product.brand,
      image: product.image,
      shape: product.shape,
      price: product.price,
      variantId: variant.id,
      variantColorName: variant.colorName,
      variantColorHex: variant.colorHex,
      lensOptionId: lens.id,
      lensOptionName: lens.name,
      lensPriceModifier: lens.priceModifier,
      quantity
    });
    toast.success(`${product.name} added to cart`, {
      action: { label: 'View cart', onClick: () => navigate('/cart') }
    });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-2 lg:gap-16">
        {/* Gallery */}
        <div>
          <div className="aspect-square w-full overflow-hidden rounded-3xl bg-[#F4EFE6]">
            <img src={product.image} alt={`${product.name} eyeglasses`} className="h-full w-full object-contain p-10" />
          </div>
          <button
            onClick={() => setTryOnOpen(true)}
            className="mt-4 flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-scan px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-scan-700">
            
            <GlassesIcon className="h-4 w-4" />
            Try it on live
          </button>
        </div>

        {/* Details */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{product.brand}</p>
          <h1 className="mt-1 font-display text-4xl text-ink">{product.name}</h1>
          <div className="mt-2 flex items-center gap-2 text-sm text-ink-500">
            <span className="flex items-center gap-1">
              <StarIcon className="h-4 w-4 fill-warning text-warning" />
              {product.rating}
            </span>
            <span>·</span>
            <span>{product.reviewCount} reviews</span>
            <span>·</span>
            <span className="capitalize">{product.shape.replace('-', ' ')}</span>
          </div>
          <p className="mt-4 font-display text-2xl text-ink">{formatInr(totalPrice)}</p>
          <p className={`mt-2 text-xs ${variant.stock ? 'text-success' : 'text-error'}`}>{variant.stock ? `${variant.stock} available in this colour` : 'Out of stock'}</p>
          <p className="mt-4 text-sm leading-relaxed text-ink-500">{product.description}</p>

          {fitRating &&
          <div className="mt-5 flex items-center gap-2 rounded-xl border border-line bg-surface p-3">
              <RulerIcon className="h-4 w-4 text-ink-500" />
              <span className="text-xs text-ink-700">
                Based on your face profile, this frame is a
              </span>
              <FitBadge rating={fitRating} />
            </div>
          }
          {!profile &&
          <Link to="/scan" className="mt-5 block rounded-xl border border-dashed border-line p-3 text-xs text-ink-500 hover:border-scan hover:text-scan-700">
              Scan your face to see a personalised fit rating for this frame →
            </Link>
          }

          {/* Variant selector (only when multiple available color options exist) */}
          {product.variants.filter((v) => (v.stock ?? 1) > 0).length > 1 && (
          <div className="mt-7">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">
              Color — <span className="normal-case text-ink-700">{variant.colorName}</span>
            </p>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {product.variants.filter((v) => (v.stock ?? 1) > 0).map((v) =>
              <button
                key={v.id}
                onClick={() => setVariantId(v.id)}
                aria-label={v.colorName}
                aria-pressed={variant.id === v.id}
                className={`relative flex !min-h-0 h-9 w-9 items-center justify-center rounded-full border-2 transition-transform duration-150 ${
                variant.id === v.id ? 'scale-110 border-ink' : 'border-transparent hover:scale-105'}`
                }>
                
                  <span className="h-7 w-7 rounded-full border border-black/10" style={{ backgroundColor: v.colorHex }} />
                  {variant.id === v.id &&
                <CheckIcon className="absolute h-3.5 w-3.5 text-white mix-blend-difference" />
                }
                </button>
              )}
            </div>
          </div>
          )}

          {/* Lens options */}
          <div className="mt-7">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Lens option</p>
            <div className="mt-3 space-y-2">
              {product.lensOptions.map((l) =>
              <label
                key={l.id}
                className={`flex cursor-pointer items-center justify-between rounded-xl border p-3.5 transition-colors duration-150 ${
                lensId === l.id ? 'border-ink bg-ink/5' : 'border-line hover:bg-ink/5'}`
                }>
                
                  <div className="flex items-center gap-3">
                    <input
                    type="radio"
                    name="lens"
                    checked={lensId === l.id}
                    onChange={() => setLensId(l.id)}
                    className="h-4 w-4 text-accent-600 focus:ring-accent-600" />
                  
                    <div>
                      <p className="text-sm font-medium text-ink">{l.name}</p>
                      <p className="text-xs text-ink-500">{l.description}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-ink">{l.priceModifier === 0 ? 'Included' : `+${formatInr(l.priceModifier)}`}</span>
                </label>
              )}
            </div>
          </div>

          {/* Quantity + add to cart */}
          <div className="mt-8 flex items-center gap-3">
            <div className="flex items-center rounded-full border border-line">
              <button
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-2.5 text-ink-700 hover:text-ink"
                aria-label="Decrease quantity">
                
                −
              </button>
              <span className="w-6 text-center text-sm font-medium text-ink">{quantity}</span>
              <button
                onClick={() => setQuantity((q) => Math.min(5, q + 1))}
                disabled={quantity >= 5}
                className="px-3.5 py-2.5 text-ink-700 hover:text-ink"
                aria-label="Increase quantity">
                
                +
              </button>
            </div>
            <button
              onClick={handleAddToCart}
              disabled={!variant.stock || quantity > variant.stock}
              className="inline-flex h-12 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink-700">
              
              Add to cart — {formatInr(totalPrice * quantity)}
            </button>
          </div>
        </div>
      </div>

      {related.length > 0 &&
      <div className="mt-20">
          <h2 className="font-display text-2xl text-ink">You might also like</h2>
          <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-4">
            {related.map((p) =>
          <ProductCard key={p.id} product={p} />
          )}
          </div>
        </div>
      }

      {tryOnOpen && (
        <TryOnModal
          productId={product.id}
          productName={product.name}
          image={product.image}
          onClose={() => setTryOnOpen(false)}
        />
      )}
    </div>);

}
