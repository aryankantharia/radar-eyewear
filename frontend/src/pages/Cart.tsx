import { Link, useNavigate } from '../navigation';
import { TrashIcon, ShoppingBagIcon, ArrowRightIcon } from 'lucide-react';
import { useCart } from '../contexts/CartContext';
import { orderTotals } from '../utils/checkout';
import { formatInr } from '../utils/currency';

export function Cart() {
  const { lines, updateQuantity, removeLine, subtotal } = useCart();
  const navigate = useNavigate();

  const {shipping, tax, total} = orderTotals(subtotal);

  if (lines.length === 0) {
    return (
      <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-24 text-center sm:px-6">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-ink/5">
          <ShoppingBagIcon className="h-6 w-6 text-ink-500" />
        </div>
        <h1 className="mt-5 font-display text-3xl text-ink">Your cart is empty</h1>
        <p className="mt-2 text-sm text-ink-500">Browse the catalogue or scan your face for personalised picks.</p>
        <div className="mt-6 flex gap-3">
          <Link to="/shop" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink-700">
            Shop all frames
          </Link>
          <Link to="/scan" className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-ink hover:bg-ink/5">
            Scan my face
          </Link>
        </div>
      </div>);

  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-display text-4xl text-ink">Your cart</h1>

      <div className="mt-8 grid grid-cols-1 gap-10 lg:grid-cols-[1fr_340px]">
        <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
          {lines.map((line) =>
          <li key={line.id} className="flex gap-3 p-3 sm:gap-4 sm:p-5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#F4EFE6] sm:h-24 sm:w-24">
                <img src={line.image} alt={line.productName} className="h-full w-full object-contain p-2" />
              </div>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-ink-500">{line.brand}</p>
                    <h3 className="text-sm font-semibold text-ink">{line.productName}</h3>
                    <div className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
                      <span className="h-3 w-3 rounded-full border border-black/10" style={{ backgroundColor: line.variantColorHex }} />
                      {line.variantColorName} · {line.lensOptionName}
                    </div>
                  </div>
                  <button
                  onClick={() => removeLine(line.id)}
                  className="rounded-full p-1.5 text-ink-500 hover:bg-error-100 hover:text-error"
                  aria-label={`Remove ${line.productName}`}>
                  
                    <TrashIcon className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-auto flex items-center justify-between pt-3">
                  <div className="flex items-center rounded-full border border-line">
                    <button
                    onClick={() => updateQuantity(line.id, line.quantity - 1)}
                    className="px-3 py-1.5 text-sm text-ink-700 hover:text-ink"
                    aria-label="Decrease quantity">
                    
                      −
                    </button>
                    <span className="w-5 text-center text-sm font-medium text-ink">{line.quantity}</span>
                    <button
                    onClick={() => updateQuantity(line.id, line.quantity + 1)}
                    disabled={line.quantity >= 5}
                    className="px-3 py-1.5 text-sm text-ink-700 hover:text-ink"
                    aria-label="Increase quantity">
                    
                      +
                    </button>
                  </div>
                  <span className="text-sm font-semibold text-ink">
                    {formatInr((line.price + line.lensPriceModifier) * line.quantity)}
                  </span>
                </div>
              </div>
            </li>
          )}
        </ul>

        <div className="h-fit rounded-2xl border border-line bg-surface p-6">
          <h2 className="text-sm font-semibold text-ink">Order summary</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between text-ink-700">
              <dt>Subtotal</dt>
              <dd>{formatInr(subtotal)}</dd>
            </div>
            <div className="flex justify-between text-ink-700">
              <dt>Shipping</dt>
              <dd>{shipping === 0 ? 'Free' : formatInr(shipping)}</dd>
            </div>
            <div className="flex justify-between text-ink-700">
              <dt>Estimated tax</dt>
              <dd>{formatInr(tax)}</dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-line pt-4 text-base font-semibold text-ink">
            <span>Total</span>
            <span>{formatInr(total)}</span>
          </div>
          <button
            onClick={() => navigate('/checkout')}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 whitespace-nowrap rounded-full bg-ink px-6 text-sm font-semibold text-white transition-colors duration-150 hover:bg-ink-700">
            
            Checkout
            <ArrowRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>);

}
