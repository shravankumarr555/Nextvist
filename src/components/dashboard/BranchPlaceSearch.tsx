"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, MapPin, Search } from "lucide-react";

interface PredictionItem {
  placeId: string;
  name: string;
  secondaryText: string;
  description: string;
}

interface BranchPlaceSearchProps {
  reviewUrl: string;
  onChangeReviewUrl: (nextUrl: string) => void;
  onSelectPlace: (place: {
    name: string;
    formattedAddress: string;
    googleReviewUrl: string;
  }) => void;
  initialQuery?: string;
}

export function BranchPlaceSearch({
  reviewUrl,
  onChangeReviewUrl,
  onSelectPlace,
  initialQuery = "",
}: BranchPlaceSearchProps) {
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [predictions, setPredictions] = useState<PredictionItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [apiUnavailableMsg, setApiUnavailableMsg] = useState<string | null>(
    null
  );
  const skipNextSearchRef = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    const q = searchQuery.trim();
    if (q.length < 2) {
      return;
    }

    const timer = setTimeout(() => {
      setIsSearching(true);
      setApiUnavailableMsg(null);
      fetch(`/api/places/autocomplete?input=${encodeURIComponent(q)}`)
        .then((res) => res.json())
        .then(
          (data: {
            configured?: boolean;
            predictions?: PredictionItem[];
            error?: string;
          }) => {
            if (data.configured === false) {
              setApiUnavailableMsg(
                "Google Maps search key is not configured yet — paste your review link manually below."
              );
              setShowManualUrl(true);
              setPredictions([]);
              setShowDropdown(false);
              return;
            }
            if (data.error && (!data.predictions || data.predictions.length === 0)) {
              setApiUnavailableMsg(data.error);
            }
            setPredictions(data.predictions ?? []);
            setShowDropdown(true);
          }
        )
        .catch(() => {
          setPredictions([]);
        })
        .finally(() => {
          setIsSearching(false);
        });
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery]);

  async function handlePickPrediction(item: PredictionItem) {
    setShowDropdown(false);
    setIsSelecting(true);
    skipNextSearchRef.current = true;
    setSearchQuery(item.description || item.name);

    try {
      const res = await fetch(
        `/api/places/details?placeId=${encodeURIComponent(item.placeId)}`
      );
      const data = (await res.json()) as {
        name?: string;
        formattedAddress?: string;
        googleReviewUrl?: string;
        error?: string;
      };

      if (!res.ok || !data.googleReviewUrl) {
        throw new Error(data.error || "Could not load place details.");
      }

      onSelectPlace({
        name: data.name || item.name,
        formattedAddress:
          data.formattedAddress || item.secondaryText || item.description,
        googleReviewUrl: data.googleReviewUrl,
      });
      setApiUnavailableMsg(null);
    } catch (err) {
      setApiUnavailableMsg(
        err instanceof Error ? err.message : "Failed to fetch place details."
      );
    } finally {
      setIsSelecting(false);
    }
  }

  const hasVerifiedPlaceLink = reviewUrl.includes("placeid=");

  return (
    <div ref={containerRef} className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-600">
          Google Maps Place Search
        </label>
        <button
          type="button"
          onClick={() => setShowManualUrl((v) => !v)}
          className="text-[11px] font-semibold text-zinc-500 underline underline-offset-2 hover:text-zinc-900"
        >
          {showManualUrl ? "Hide manual URL" : "Or paste a manual review URL"}
        </button>
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            const nextVal = e.target.value;
            setSearchQuery(nextVal);
            if (nextVal.trim().length < 2) {
              setPredictions([]);
              setShowDropdown(false);
            }
          }}
          onFocus={() => {
            if (predictions.length > 0) setShowDropdown(true);
          }}
          placeholder="Search shop name (e.g. Drawcans Pvt Ltd Doddaballapura)"
          className="w-full rounded-2xl border border-zinc-200 bg-white py-2.5 pl-10 pr-9 text-sm outline-none focus:border-zinc-950"
        />
        {(isSearching || isSelecting) && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-zinc-400" />
        )}

        {showDropdown && predictions.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1.5 max-h-60 overflow-y-auto rounded-2xl border border-black/10 bg-white p-1.5 shadow-xl">
            {predictions.map((item) => (
              <button
                key={item.placeId}
                type="button"
                onClick={() => void handlePickPrediction(item)}
                className="flex w-full items-start gap-2.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-[#EFECE6]"
              >
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#1C1917]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-zinc-950">
                    {item.name}
                  </p>
                  {item.secondaryText && (
                    <p className="truncate text-xs text-zinc-500">
                      {item.secondaryText}
                    </p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {apiUnavailableMsg && (
        <p className="text-[11px] font-medium text-amber-700">
          {apiUnavailableMsg}
        </p>
      )}

      {reviewUrl && (
        <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="truncate font-medium">
            {hasVerifiedPlaceLink
              ? `Verified Google Review link ready: ${reviewUrl}`
              : `Review link set: ${reviewUrl}`}
          </span>
        </div>
      )}

      {showManualUrl && (
        <div>
          <input
            type="text"
            value={reviewUrl}
            onChange={(e) => onChangeReviewUrl(e.target.value)}
            placeholder="https://search.google.com/local/writereview?placeid=..."
            className="w-full rounded-2xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-xs outline-none focus:border-zinc-950 focus:bg-white"
          />
        </div>
      )}
    </div>
  );
}
