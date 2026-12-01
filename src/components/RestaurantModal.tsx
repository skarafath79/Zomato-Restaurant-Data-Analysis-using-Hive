import { X, MapPin, Star, Truck, CalendarCheck, ThumbsUp, Wallet } from 'lucide-react';
import type { RestaurantRecord } from '../types/zomato';

interface RestaurantModalProps {
  restaurant: RestaurantRecord | null;
  onClose: () => void;
}

export function RestaurantModal({ restaurant, onClose }: RestaurantModalProps) {
  if (!restaurant) return null;

  const ratingColorText =
    restaurant.aggregate_rating >= 4.5
      ? 'text-emerald-700'
      : restaurant.aggregate_rating >= 4.0
      ? 'text-green-700'
      : restaurant.aggregate_rating >= 3.5
      ? 'text-amber-700'
      : restaurant.aggregate_rating > 0
      ? 'text-red-700'
      : 'text-slate-500';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="restaurant-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-200">
          <div>
            <div className="text-xs text-slate-500 font-mono tabular-nums">
              ID #{restaurant.restaurant_id} · {restaurant.city}, {restaurant.country}
            </div>
            <h2
              id="restaurant-modal-title"
              className="text-xl font-bold text-slate-900 mt-1"
            >
              {restaurant.restaurant_name}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            aria-label="Close restaurant details"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="border border-slate-200 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Star className="w-3.5 h-3.5" />
                <span>Aggregate Rating</span>
              </div>
              <div className={`text-xl font-bold tabular-nums mt-1 ${ratingColorText}`}>
                {restaurant.aggregate_rating > 0 ? restaurant.aggregate_rating.toFixed(1) : '0.0'}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {restaurant.rating_text} · {restaurant.rating_color}
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Wallet className="w-3.5 h-3.5" />
                <span>Cost for Two</span>
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                {restaurant.average_cost_for_two.toLocaleString()}
              </div>
              <div className="text-xs text-slate-500 mt-0.5 truncate" title={restaurant.currency}>
                {restaurant.currency} · Tier {restaurant.price_range}
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Total Votes</span>
              </div>
              <div className="text-xl font-bold text-slate-900 tabular-nums mt-1">
                {restaurant.votes.toLocaleString()}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Community reviews</div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3">
              <div className="text-xs text-slate-500">Service Flags</div>
              <div className="mt-1.5 space-y-1 text-xs">
                <div className="flex items-center gap-1.5 text-slate-700">
                  <Truck className="w-3.5 h-3.5 text-slate-400" />
                  <span>Delivery: {restaurant.has_online_delivery}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-700">
                  <CalendarCheck className="w-3.5 h-3.5 text-slate-400" />
                  <span>Booking: {restaurant.has_table_booking}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-4 border-t border-slate-200 pt-5">
            <div>
              <h3 className="text-xs font-semibold text-slate-500">Cuisines Served</h3>
              <p className="text-sm font-medium text-slate-900 mt-1">{restaurant.cuisines}</p>
            </div>

            <div>
              <h3 className="text-xs font-semibold text-slate-500">Location & Coordinates</h3>
              <div className="flex items-start gap-2 mt-1 text-sm text-slate-700">
                <MapPin className="w-4 h-4 text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <p>{restaurant.address}</p>
                  <p className="text-xs text-slate-500 font-mono tabular-nums mt-1">
                    Locality: {restaurant.locality} · Country Code: {restaurant.country_code} · Lat{' '}
                    {restaurant.latitude.toFixed(4)}, Lon {restaurant.longitude.toFixed(4)}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors"
          >
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
}
