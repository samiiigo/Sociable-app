import { useEffect, useRef } from "react";
import L from "leaflet";
import { MapPin, RotateCcw } from "lucide-react";
import "leaflet/dist/leaflet.css";
import "./map.css";

const SAN_MARCOS = [29.8833, -97.9414];
const DEFAULT_ZOOM = 13;

export function MapView() {
  const containerRef = useRef(null);
  const mapRef = useRef(null);

  useEffect(() => {
    const map = L.map(containerRef.current, {
      center: SAN_MARCOS,
      zoom: DEFAULT_ZOOM,
      minZoom: 3,
      maxZoom: 19,
      zoomControl: false,
      maxBounds: [
        [-85.0511, -Infinity],
        [85.0511, Infinity],
      ],
      maxBoundsViscosity: 1,
    });

    mapRef.current = map;

    L.control.zoom({ position: "topright" }).addTo(map);

    const tiles = L.tileLayer(
      "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    );
    tiles.addTo(map);

    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(containerRef.current);
    return () => {
      observer.disconnect();
      tiles.off();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  return (
    <section
      aria-label="Explore the map"
      className="flex h-full min-h-0 min-w-0 flex-1 flex-col bg-[var(--color-bg)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-border)] px-4 py-3 sm:px-6">
        <div>
          <h1 className="flex items-center gap-2 text-base font-semibold text-[var(--color-text)]">
            <MapPin
              aria-hidden="true"
              className="size-4 text-[var(--color-accent-text)]"
            />
            Explore San Marcos
          </h1>

          <p className="mt-1 text-xs text-[var(--color-muted)]">
            Drag to explore. Scroll, pinch, or use + / − to zoom.
          </p>
        </div>

        <button
          type="button"
          onClick={() => mapRef.current?.setView(SAN_MARCOS, DEFAULT_ZOOM)}
          className="flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs text-[var(--color-text)] hover:bg-[var(--color-surface-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-accent)]"
        >
          <RotateCcw aria-hidden="true" className="size-3.5" />
          Reset view
        </button>
      </div>

      <div
        ref={containerRef}
        role="region"
        aria-label="Interactive map. Use arrow keys to pan and plus or minus to zoom."
        className="sociable-map relative z-0 min-h-0 w-full flex-1"
      />
    </section>
  );
}
