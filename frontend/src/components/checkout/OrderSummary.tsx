import type { CartLine } from '../../types/cart';
import { formatInr } from '../../utils/currency';

interface OrderSummaryProps {
  lines: CartLine[];
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
}

export function OrderSummary({ lines, subtotal, shipping, tax, total }: OrderSummaryProps) {
  return (
    <div className="h-fit rounded-2xl border border-line bg-surface p-6">
      <h2 className="text-sm font-semibold text-ink">Order summary</h2>
      <ul className="mt-4 space-y-3">
        {lines.map((line) =>
        <li key={line.id} className="flex items-center gap-3">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-[#F4EFE6]">
              <img src={line.image} alt={line.productName} className="h-full w-full object-contain p-1.5" />
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-ink text-[10px] font-bold text-white">
                {line.quantity}
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-ink">{line.productName}</p>
              <p className="text-[11px] text-ink-500">{line.variantColorName}</p>
            </div>
            <span className="text-xs font-semibold text-ink">{formatInr((line.price + line.lensPriceModifier) * line.quantity)}</span>
          </li>
        )}
      </ul>
      <dl className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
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
      <div className="mt-3 flex justify-between border-t border-line pt-3 text-base font-semibold text-ink">
        <span>Total</span>
        <span>{formatInr(total)}</span>
      </div>
    </div>);

}
