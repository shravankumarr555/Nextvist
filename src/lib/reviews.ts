export interface ResolvedReviewInput {
  googleReviewUrl: string;
  shopLocationQuery: string;
  isDirectUrl: boolean;
}

const HTTP_URL_REGEX = /^https?:\/\//i;

/**
 * Accepts either a direct Google Review / Maps URL OR a plain-text shop name,
 * Plus Code, or address (e.g. "7GWQ+HFR Gagan enterprises, Doddaballapura"),
 * normalizing both into a usable Google Review / Maps destination and map query.
 */
export function resolveReviewAndLocationInput(
  rawInput: string,
  existingLocationQuery = ""
): ResolvedReviewInput {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      googleReviewUrl: "",
      shopLocationQuery: existingLocationQuery.trim(),
      isDirectUrl: false,
    };
  }

  if (HTTP_URL_REGEX.test(trimmed)) {
    const extracted = extractLocationQueryFromUrl(trimmed);
    return {
      googleReviewUrl: trimmed,
      shopLocationQuery: extracted || existingLocationQuery.trim() || trimmed,
      isDirectUrl: true,
    };
  }

  // Plain-text shop name / Plus Code / address search query
  const mapsSearchUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    trimmed
  )}`;

  return {
    googleReviewUrl: mapsSearchUrl,
    shopLocationQuery: trimmed,
    isDirectUrl: false,
  };
}

export function extractLocationQueryFromUrl(urlString: string): string {
  try {
    const parsed = new URL(urlString);
    const qParam =
      parsed.searchParams.get("query") || parsed.searchParams.get("q");
    if (qParam?.trim()) {
      return qParam.trim();
    }

    const placeMatch = parsed.pathname.match(/\/maps\/place\/([^/]+)/i);
    if (placeMatch?.[1]) {
      return decodeURIComponent(placeMatch[1].replace(/\+/g, " ")).trim();
    }

    return "";
  } catch {
    return "";
  }
}

export function getGoogleMapsEmbedUrl(
  queryOrUrl: string,
  mapsApiKey?: string
): string | null {
  const trimmed = queryOrUrl.trim();
  if (!trimmed) return null;

  const query = HTTP_URL_REGEX.test(trimmed)
    ? extractLocationQueryFromUrl(trimmed) || trimmed
    : trimmed;

  if (!query) return null;

  const key = mapsApiKey?.trim();
  if (key) {
    return `https://www.google.com/maps/embed/v1/place?key=${encodeURIComponent(
      key
    )}&q=${encodeURIComponent(query)}`;
  }

  return `https://www.google.com/maps?q=${encodeURIComponent(query)}&output=embed`;
}
