import type { Flight } from '../types/api';
import { formatDuration, formatPrice, formatStops } from '../utils/format';

type Props = {
  flight: Flight;
  onViewDeal: (flight: Flight) => void;
  nightMode?: boolean;
};

export default function FlightCard({ flight, onViewDeal, nightMode = false }: Props) {
  const stopDots = Math.min(flight.stopsCount + 2, 5);
  const nodePositions = Array.from({ length: stopDots }).map((_, idx) =>
    stopDots === 1 ? 50 : (idx / (stopDots - 1)) * 100
  );

  return (
    <article className={`rounded-2xl border p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${nightMode ? 'border-white/15 bg-slate-900/70' : 'border-slate-200 bg-white'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className={`text-sm font-semibold ${nightMode ? 'text-white' : 'text-slate-900'}`}>{flight.airlineName}</p>
          <p className="text-xs text-slate-500">{flight.airlineCode}</p>
        </div>

        <p className={`text-xl font-bold ${nightMode ? 'text-sky-300' : 'text-slate-900'}`}>{formatPrice(flight.price)}</p>
      </div>

      <div className={`mt-4 rounded-xl border p-3 ${nightMode ? 'border-cyan-300/20 bg-slate-900/70' : 'border-sky-200/40 bg-sky-50/45'}`}>
        <div className={`mb-2 flex items-center justify-between text-xs font-semibold ${nightMode ? 'text-cyan-200' : 'text-sky-700'}`}>
          <span>{flight.fromAirport}</span>
          <span>{formatDuration(flight.durationMinutes)}</span>
          <span>{flight.toAirport}</span>
        </div>
        <div className="relative h-7 overflow-hidden rounded-full">
          <div className={`route-rail ${nightMode ? 'route-rail-night' : 'route-rail-day'}`} />
          <div className={`route-flow ${nightMode ? 'route-flow-night' : 'route-flow-day'}`} />
          <div className="flight-plane-wrap">
            <span className={`flight-plane ${nightMode ? 'flight-plane-night' : 'flight-plane-day'}`} aria-hidden="true">
              ✈
            </span>
          </div>
          {nodePositions.map((position, idx) => (
            <span
              key={idx}
              className={`route-node ${nightMode ? 'route-node-night' : 'route-node-day'}`}
              style={{ left: `calc(${position}% - 5px)`, animationDelay: `${idx * 0.22}s` }}
            />
          ))}
        </div>
      </div>

      <div className={`mt-4 grid gap-2 text-sm sm:grid-cols-4 ${nightMode ? 'text-slate-200' : 'text-slate-700'}`}>
        <div>
          <p className="text-xs text-slate-500">Departure</p>
          <p className="font-semibold">{flight.departureTime.slice(0, 5)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Arrival</p>
          <p className="font-semibold">{flight.arrivalTime.slice(0, 5)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Duration</p>
          <p className="font-semibold">{formatDuration(flight.durationMinutes)}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Stops</p>
          <p className="font-semibold">{formatStops(flight.stopsCount)}</p>
        </div>
      </div>

      <div className="mt-4 flex justify-end">
        <button
          onClick={() => onViewDeal(flight)}
          className="rounded-xl bg-sky-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-600"
        >
          View Deal
        </button>
      </div>
    </article>
  );
}
