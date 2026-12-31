# Lift Operation System — React Simulation

A browser-based single-elevator simulation with floor selection, a basic direction-aware request scheduler, automatic door dwell, passenger/load simulation, safety-mode demonstrations, and an activity log.

## Requirements
- Node.js 18 or later
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (normally http://localhost:5173).

## Production build
```bash
npm run build
npm run preview
```

## Included features
- 11 floors: Ground (G) through 10
- Cabin floor selection and duplicate-request prevention
- Current-floor and direction indicators
- Basic single-car request scheduling
- Automatic door close after a 5-second dwell
- Door obstruction simulation that prevents closing
- Passenger entry/exit simulation (75 kg per passenger)
- Configurable-in-code capacity constants (8 passengers / 600 kg)
- Live, route-aware expected wait time for each queued floor, including intermediate stops, travel direction, and door dwell/transit time
- Live passenger spaces and remaining weight, constrained by both passenger and weight limits
- Green available-capacity and yellow limited-capacity indicators
- Emergency stop, fire alarm, maintenance and power-failure simulation
- Request queue, status messages and activity log
- Reset simulation

## Important limitations
This is an educational UI/state simulation only. It is not certified, validated, or suitable for controlling a physical elevator. It does not implement real door interlocks, brakes, overspeed governors, buffers, emergency communication, fire-service recall, rescue operation, electrical safety circuits, redundant sensors, or code-compliant controller logic. Do not connect it to lift hardware. Real elevators must use certified controllers and be designed, installed, inspected and maintained under applicable local regulations by qualified professionals.

## Suggested manual test cases
1. Select floor 5 from Ground; confirm the car moves up and stops at 5.
2. Queue floors 3 and 8 while idle at Ground; verify requests are serviced.
3. Select the current floor; verify no unnecessary travel occurs.
4. Press the same floor twice; verify only one queue item appears.
5. Open doors and simulate obstruction; attempt to close; verify closing is prevented.
6. Open doors and add/remove passengers; verify passenger spaces, load, remaining weight, and capacity status update.
7. Queue multiple floors; verify each waiting request shows a live ETA reflecting direction, intermediate stops, and door timing.
7. Try to add passengers beyond the configured limit; verify entry is denied.
8. Activate emergency stop during travel; verify normal movement is suspended.
9. Activate fire mode; verify passenger requests are disabled and queued requests are cleared.
10. Enable maintenance or power failure; verify new requests are rejected.
11. Clear logs and reset; verify the simulation returns to Ground/standby.
