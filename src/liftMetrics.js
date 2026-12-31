export const MAX_PASSENGERS = 8;
export const MAX_WEIGHT = 600;
export const ASSUMED_PASSENGER_WEIGHT = 75;
export const FLOOR_TRAVEL_SECONDS = 0.9;
export const DOOR_DWELL_SECONDS = 5;
export const DOOR_TRANSIT_SECONDS = 1;

export function getCapacity(passengers, weightKg) {
  const remainingWeightKg = Math.max(0, MAX_WEIGHT - weightKg);
  const availableSpaces = Math.max(0, Math.min(
    MAX_PASSENGERS - passengers,
    Math.floor(remainingWeightKg / ASSUMED_PASSENGER_WEIGHT),
  ));

  return {
    availableSpaces,
    remainingWeightKg,
    isLimited: availableSpaces <= 2 || remainingWeightKg <= ASSUMED_PASSENGER_WEIGHT * 2,
  };
}

export function estimateArrivalSeconds({ floor, direction, door, doorSeconds, requests, target }) {
  if (floor === target) return 0;

  const pending = new Set([...requests, target]);
  pending.delete(floor);
  let currentFloor = floor;
  let currentDirection = direction;
  let seconds = door === 'open' ? Math.max(0, doorSeconds) + DOOR_TRANSIT_SECONDS : 0;

  for (let steps = 0; steps < 10000; steps += 1) {
    if (currentDirection === 'idle') {
      const above = [...pending].filter(request => request > currentFloor).sort((a, b) => a - b);
      const below = [...pending].filter(request => request < currentFloor).sort((a, b) => b - a);
      const next = above.length ? above[0] : below[0];
      if (next === undefined) return null;
      currentDirection = next > currentFloor ? 'up' : 'down';
    }

    currentFloor += currentDirection === 'up' ? 1 : -1;
    seconds += FLOOR_TRAVEL_SECONDS;

    if (currentFloor === target) return seconds + DOOR_TRANSIT_SECONDS;

    if (pending.has(currentFloor)) {
      pending.delete(currentFloor);
      seconds += DOOR_TRANSIT_SECONDS + DOOR_DWELL_SECONDS + DOOR_TRANSIT_SECONDS;
      currentDirection = 'idle';
    } else if (![...pending].some(request => currentDirection === 'up'
      ? request > currentFloor
      : request < currentFloor)) {
      currentDirection = 'idle';
    }
  }

  return null;
}
