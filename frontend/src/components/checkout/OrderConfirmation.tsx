import { Link } from '../../navigation';
import { CheckCircle2Icon } from 'lucide-react';
import type { Order } from '../../types/user';
import { formatInr } from '../../utils/currency';

export function OrderConfirmation({ order }: {order: Order;}) {
  return (
    <div className="mx-auto max-w-lg py-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success-100">
        <CheckCircle2Icon className="h-7 w-7 text-success" />
      </div>
      <h1 className="mt-5 font-display text-3xl text-ink">Order confirmed</h1>
      <p className="mt-2 text-sm text-ink-500">
        Thanks, {order.address.fullName.split(' ')[0]}! Your order <span className="font-medium text-ink">#{order.id}</span> is
        confirmed. This is a test-mode order — no real payment was charged and nothing will ship.
      </p>

      <div className="mt-7 rounded-2xl border border-line bg-surface p-5 text-left">
        <ul className="divide-y divide-line">
          {order.items.map((item, i) =>
          <li key={i} className="flex items-center gap-3 py-3">
              <img src={item.image} alt={item.productName} className="h-12 w-12 rounded-lg bg-[#F4EFE6] object-contain p-1" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-ink">{item.productName}</p>
                <p className="text-xs text-ink-500">{item.variantColorName} · Qty {item.quantity}</p>
              </div>
              <span className="text-sm font-semibold text-ink">{formatInr(item.unitPrice * item.quantity)}</span>
            </li>
          )}
        </ul>
        <div className="mt-3 flex justify-between border-t border-line pt-3 text-sm font-semibold text-ink">
          <span>Total (not charged)</span>
          <span>{formatInr(order.total)}</span>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Link to="/shop" className="rounded-full border border-line px-6 py-3 text-sm font-semibold text-ink hover:bg-ink/5">
          Continue shopping
        </Link>
        <Link to="/account" className="rounded-full bg-ink px-6 py-3 text-sm font-semibold text-white hover:bg-ink-700">
          View order history
        </Link>
      </div>
    </div>);

}
