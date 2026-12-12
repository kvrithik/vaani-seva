const express = require('express');

const router = express.Router();

const OSM_HEADERS = {
  'User-Agent': 'VaaniSeva/1.0 (Civic Document Guide)',
  'Accept': 'application/json'
};

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];

function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two coordinates.
 */
function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Formats a concise human-readable address from Nominatim reverse-geocode payload.
 */
function formatNominatimAddress(data) {
  if (!data || typeof data !== 'object') return '';
  const addr = data.address || {};
  const parts = [
    addr.neighbourhood || addr.suburb || addr.quarter || addr.village || addr.town,
    addr.city || addr.state_district || addr.county,
    addr.state,
    addr.postcode
  ].filter(Boolean);
  if (parts.length > 0) {
    // Deduplicate consecutive identical parts
    return parts.filter((val, idx, arr) => idx === 0 || val !== arr[idx - 1]).join(', ');
  }
  return data.display_name || '';
}

function classifyCenter(tags = {}) {
  const nameLower = (tags.name || '').toLowerCase();
  if (/csc|common service|jan seva|e-seva|e-mitra|akshaya|grama one|bangalore one|karnataka one|sevai maiyam/i.test(nameLower)) {
    return 'Citizen Service Center (CSC)';
  }
  if (tags.amenity === 'internet_cafe' || /cyber|internet/i.test(nameLower)) {
    return 'Cyber Cafe / Internet';
  }
  if (tags.shop === 'copyshop' || /xerox|print|copy/i.test(nameLower)) {
    return 'Print & Xerox Center';
  }
  return 'Computer Center';
}

function formatOsmTagsAddress(tags = {}) {
  const parts = [
    tags['addr:housenumber'],
    tags['addr:street'],
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:town'],
    tags['addr:postcode']
  ].filter(Boolean);
  return parts.join(', ');
}

/**
 * Parses Overpass elements, computes distance from (lat, lng), deduplicates, and returns top N nearest.
 */
function extractNearestCenters(elements, lat, lng, limit = 3) {
  if (!Array.isArray(elements)) return [];
  const seen = new Set();
  const centers = [];

  for (const el of elements) {
    const tags = el.tags || {};
    const cLat = typeof el.lat === 'number' ? el.lat : el.center?.lat;
    const cLng = typeof el.lon === 'number' ? el.lon : el.center?.lon;
    if (typeof cLat !== 'number' || typeof cLng !== 'number') continue;

    const rawName = (tags.name || tags['name:en'] || '').trim();
    const category = classifyCenter(tags);
    const name = rawName || category;

    // Deduplicate nearby identical entries
    const dedupeKey = `${name.toLowerCase()}|${cLat.toFixed(4)}|${cLng.toFixed(4)}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const distanceKm = haversineKm(lat, lng, cLat, cLng);
    centers.push({
      id: `${el.type || 'node'}-${el.id}`,
      name,
      category,
      lat: cLat,
      lng: cLng,
      distanceKm: Math.round(distanceKm * 100) / 100,
      address: formatOsmTagsAddress(tags),
      phone: tags.phone || tags['contact:phone'] || '',
      openingHours: tags.opening_hours || '',
      directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${cLat},${cLng}`
    });
  }

  centers.sort((a, b) => a.distanceKm - b.distanceKm);
  return centers.slice(0, limit);
}

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const trimmed = text.trim();
    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      throw new Error('Upstream returned non-JSON response');
    }
    return JSON.parse(trimmed);
  } finally {
    clearTimeout(timer);
  }
}

async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=16&addressdetails=1`;
    const data = await fetchJsonWithTimeout(url, { headers: OSM_HEADERS }, 7000);
    return formatNominatimAddress(data) || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  } catch {
    return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
  }
}

async function queryOverpass(lat, lng, radiusMeters) {
  const query = `[out:json][timeout:15];(
    nw["amenity"="internet_cafe"](around:${radiusMeters},${lat},${lng});
    nw["shop"="computer"](around:${radiusMeters},${lat},${lng});
    nw["shop"="copyshop"](around:${radiusMeters},${lat},${lng});
  );out center 30;`;

  let lastErr = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const data = await fetchJsonWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { ...OSM_HEADERS, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`
        },
        20000
      );
      return Array.isArray(data.elements) ? data.elements : [];
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Overpass API unavailable');
}

async function queryNominatimFallback(lat, lng, radiusKm = 6) {
  const latDelta = radiusKm / 111;
  const lngDelta = radiusKm / (111 * Math.cos(toRadians(lat)));
  const viewbox = `${(lng - lngDelta).toFixed(4)},${(lat + latDelta).toFixed(4)},${(lng + lngDelta).toFixed(4)},${(lat - latDelta).toFixed(4)}`;
  const terms = ['internet cafe', 'computer center', 'xerox'];
  const elements = [];

  for (const term of terms) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(term)}&viewbox=${viewbox}&bounded=1&limit=5&addressdetails=1`;
      const rows = await fetchJsonWithTimeout(url, { headers: OSM_HEADERS }, 6000);
      if (Array.isArray(rows)) {
        for (const row of rows) {
          elements.push({
            type: 'node',
            id: row.place_id,
            lat: Number(row.lat),
            lon: Number(row.lon),
            tags: {
              name: row.name || (row.display_name || '').split(',')[0],
              amenity: term === 'internet cafe' ? 'internet_cafe' : undefined,
              shop: term === 'xerox' ? 'copyshop' : 'computer'
            }
          });
        }
      }
    } catch {
      // Ignore individual term failure in fallback
    }
  }
  return elements;
}

async function findCentersAround(lat, lng) {
  try {
    let radiusUsedKm = 5;
    const initialElements = await queryOverpass(lat, lng, 5000);
    let centers = extractNearestCenters(initialElements, lat, lng, 3);

    if (centers.length < 3) {
      const expandedElements = await queryOverpass(lat, lng, 12000);
      centers = extractNearestCenters(expandedElements, lat, lng, 3);
      radiusUsedKm = 12;
    }
    return { radiusUsedKm, centers };
  } catch (overpassErr) {
    console.warn('Overpass unavailable, using Nominatim POI fallback:', overpassErr.message);
    const fallbackElements = await queryNominatimFallback(lat, lng, 8);
    const centers = extractNearestCenters(fallbackElements, lat, lng, 3);
    return { radiusUsedKm: 8, centers };
  }
}

/**
 * GET /api/centers/nearby?lat=...&lng=...
 * Reverse geocodes present address via Nominatim and fetches 3 nearest centers via Overpass.
 */
router.get('/nearby', async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return res.status(400).json({ code: 'invalid-coords', error: 'Valid latitude and longitude are required.' });
  }

  try {
    const [address, lookup] = await Promise.all([
      reverseGeocode(lat, lng),
      findCentersAround(lat, lng)
    ]);

    return res.json({
      location: { lat, lng, address },
      radiusKm: lookup.radiusUsedKm,
      centers: lookup.centers
    });
  } catch (err) {
    console.error('Nearby centers lookup failed:', err.message);
    return res.status(502).json({
      code: 'osm-unavailable',
      error: 'Could not reach OpenStreetMap right now. Please try again in a moment.'
    });
  }
});

/**
 * GET /api/centers/search?q=600040
 * Forward geocodes a PIN code or area name via Nominatim, then finds 3 nearest centers.
 */
router.get('/search', async (req, res) => {
  const queryText = String(req.query.q || '').trim();
  if (!queryText || queryText.length < 2 || queryText.length > 100) {
    return res.status(400).json({ code: 'invalid-query', error: 'Please enter a valid PIN code or area name.' });
  }

  try {
    const geoUrl = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=in&limit=1&addressdetails=1&q=${encodeURIComponent(queryText)}`;
    const geoResults = await fetchJsonWithTimeout(geoUrl, { headers: OSM_HEADERS }, 8000);

    if (!Array.isArray(geoResults) || geoResults.length === 0) {
      return res.status(404).json({
        code: 'location-not-found',
        error: `Could not find "${queryText}". Try a 6-digit PIN code or city/area name.`
      });
    }

    const match = geoResults[0];
    const lat = Number(match.lat);
    const lng = Number(match.lon);
    const address = formatNominatimAddress(match) || match.display_name || queryText;

    const lookup = await findCentersAround(lat, lng);

    return res.json({
      location: { lat, lng, address },
      radiusKm: lookup.radiusUsedKm,
      centers: lookup.centers
    });
  } catch (err) {
    console.error('Area center search failed:', err.message);
    return res.status(502).json({
      code: 'osm-unavailable',
      error: 'Could not reach OpenStreetMap right now. Please try again in a moment.'
    });
  }
});

module.exports = router;
module.exports.haversineKm = haversineKm;
module.exports.formatNominatimAddress = formatNominatimAddress;
module.exports.extractNearestCenters = extractNearestCenters;
module.exports.classifyCenter = classifyCenter;
