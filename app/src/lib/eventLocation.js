function coordinateNumber(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return NaN;
  return Number(value.trim());
}

export function normalizeMapCoordinates(event) {
  const latitude = coordinateNumber(event?.latitude);
  const longitude = coordinateNumber(event?.longitude);
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90
    && Number.isFinite(longitude) && Math.abs(longitude) <= 180
    ? [latitude, longitude] : null;
}

export function hasMapCoordinates(event) {
  return normalizeMapCoordinates(event) !== null;
}
