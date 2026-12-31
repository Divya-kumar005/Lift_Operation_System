import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDown, ArrowUp, Bell, DoorClosed, DoorOpen, Gauge, Power, RotateCcw, ShieldAlert, Wrench, X } from 'lucide-react';
import { estimateArrivalSeconds, getCapacity, MAX_PASSENGERS, MAX_WEIGHT } from './liftMetrics.js';

const MIN_FLOOR = 0;
const MAX_FLOOR = 10;
const floorName = n => n === 0 ? 'G' : String(n);
const stamp = () => new Date().toLocaleTimeString();

export default function App() {
  const [floor, setFloor] = useState(0);
  const [direction, setDirection] = useState('idle');
  const [door, setDoor] = useState('closed');
  const [requests, setRequests] = useState([]);
  const [inside, setInside] = useState([]);
  const [arrivalRequest, setArrivalRequest] = useState(null);
  const [weight, setWeight] = useState(0);
  const [passengers, setPassengers] = useState(0);
  const [obstruction, setObstruction] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [emergency, setEmergency] = useState(false);
  const [fireAlarm, setFireAlarm] = useState(false);
  const [power, setPower] = useState(true);
  const [doorSeconds, setDoorSeconds] = useState(5);
  const [logs, setLogs] = useState([{ time: stamp(), message: 'System initialized. Lift is ready at Ground floor.', type: 'ok' }]);
  const [notice, setNotice] = useState('Ready for requests');
  const timer = useRef(null);
  const doorTimer = useRef(null);

  const blocked = emergency || fireAlarm || maintenance || !power;
  const status = emergency ? 'EMERGENCY STOP' : fireAlarm ? 'FIRE MODE' : !power ? 'POWER FAILURE' : maintenance ? 'MAINTENANCE' : direction === 'idle' ? 'STANDBY' : direction === 'up' ? 'MOVING UP' : 'MOVING DOWN';
  const sortedRequests = useMemo(() => [...requests].sort((a,b) => a-b), [requests]);
  const capacity = useMemo(() => getCapacity(passengers, weight), [passengers, weight]);
  const requestWaitTimes = useMemo(() => new Map(requests.map(target => [
    target,
    blocked ? null : estimateArrivalSeconds({ floor, direction, door, doorSeconds, requests, target }),
  ])), [blocked, floor, direction, door, doorSeconds, requests]);
  const arrivalSeconds = useMemo(() => arrivalRequest && !arrivalRequest.arrived && !blocked
    ? estimateArrivalSeconds({ floor, direction, door, doorSeconds, requests, target: arrivalRequest.floor })
    : null, [arrivalRequest, blocked, floor, direction, door, doorSeconds, requests]);
  const arrivalText = blocked
    ? 'Unavailable'
    : arrivalRequest?.arrived
      ? 'Arrived'
      : arrivalRequest
        ? arrivalSeconds === null ? 'Calculating' : `~${Math.ceil(arrivalSeconds)} sec`
        : 'No active request';

  function log(message, type='info') {
    setLogs(prev => [{ time: stamp(), message, type }, ...prev].slice(0, 40));
  }
  function addRequest(target, source='Cabin') {
    if (!Number.isInteger(target) || target < MIN_FLOOR || target > MAX_FLOOR) return;
    if (blocked) { setNotice('Request rejected: lift unavailable'); log(`Floor ${floorName(target)} request rejected: lift unavailable`, 'bad'); return; }
    if (target === floor && direction === 'idle' && door !== 'closed') { setArrivalRequest({ floor: target, arrived: true }); setNotice('Lift is already at this floor'); return; }
    if (target === floor && direction === 'idle') { setArrivalRequest({ floor: target, arrived: true }); openDoors(); setNotice('Already on selected floor'); return; }
    if (requests.includes(target) || inside.includes(target)) { setArrivalRequest({ floor: target, arrived: false }); setNotice(`Floor ${floorName(target)} is already queued`); return; }
    setRequests(prev => [...prev, target]);
    setArrivalRequest({ floor: target, arrived: false });
    setNotice(`Floor ${floorName(target)} added to queue`);
    log(`${source} request: floor ${floorName(target)}`, 'ok');
  }
  function cancelRequest(target) {
    setRequests(prev => prev.filter(request => request !== target));
    setInside(prev => prev.filter(destination => destination !== target));
    setArrivalRequest(current => current?.floor === target ? null : current);
    setNotice(`Floor ${floorName(target)} removed from the queue`);
    log(`Floor ${floorName(target)} request cancelled`, 'warn');
  }
  function clearRequests() {
    if (!requests.length) return;
    setRequests([]);
    setInside([]);
    setArrivalRequest(null);
    setNotice('All pending requests cleared');
    log('All pending floor requests cancelled', 'warn');
  }
  function openDoors() {
    if (blocked || direction !== 'idle') return;
    clearInterval(doorTimer.current);
    setDoor('open'); setDoorSeconds(5); log('Doors opened'); setNotice('Doors open');
  }
  function closeDoors() {
    if (blocked) return;
    if (obstruction) { setDoor('open'); setNotice('Door obstruction: closing prevented'); log('Door closing prevented by obstruction', 'bad'); return; }
    setDoor('closed'); setDoorSeconds(5); log('Doors closed'); setNotice('Doors closed');
  }
  function toggleObstruction() {
    setObstruction(v => !v);
    if (!obstruction) { setDoor('open'); setNotice('Obstruction detected — doors held open'); log('Door safety sensor detected obstruction', 'bad'); }
    else { setNotice('Obstruction cleared'); log('Door obstruction cleared', 'ok'); }
  }
  function toggleEmergency() {
    setEmergency(v => !v);
    if (!emergency) { setDirection('idle'); setDoor('open'); setNotice('Emergency stop activated'); log('EMERGENCY STOP activated. Normal operation suspended.', 'bad'); }
    else { setNotice('Emergency stop released. Check conditions before resuming'); log('Emergency stop released; operator check required', 'warn'); }
  }
  function toggleFire() {
    setFireAlarm(v => !v);
    if (!fireAlarm) { setDirection('idle'); setRequests([]); setArrivalRequest(null); setDoor('open'); setNotice('Fire mode active — do not use lift'); log('Fire alarm active. Passenger operation disabled.', 'bad'); }
    else { setNotice('Fire alarm cleared; inspection required'); log('Fire alarm cleared; inspection required before service', 'warn'); }
  }
  function resetSystem() {
    setEmergency(false); setFireAlarm(false); setMaintenance(false); setPower(true); setObstruction(false);
    setDirection('idle'); setDoor('closed'); setRequests([]); setInside([]); setArrivalRequest(null); setWeight(0); setPassengers(0);
    setNotice('System reset to standby'); log('Simulation reset by operator', 'warn');
  }

  // Door dwell countdown. Obstruction or blocked modes keep doors open.
  useEffect(() => {
    if (door !== 'open' || blocked || obstruction) return;
    doorTimer.current = setInterval(() => setDoorSeconds(s => {
      if (s <= 1) { clearInterval(doorTimer.current); setDoor('closed'); log('Automatic door close'); return 5; }
      return s - 1;
    }), 1000);
    return () => clearInterval(doorTimer.current);
  }, [door, blocked, obstruction]);

  // Deterministic single-car scheduler: continue in current direction while stops remain ahead,
  // otherwise reverse toward the nearest outstanding stop.
  useEffect(() => {
    if (blocked || door !== 'closed' || direction !== 'idle' || requests.length === 0) return;
    const above = requests.filter(r => r > floor).sort((a,b) => a-b);
    const below = requests.filter(r => r < floor).sort((a,b) => b-a);
    let next;
    if (above.length && below.length) next = above[0];
    else if (above.length) next = above[0];
    else if (below.length) next = below[0];
    if (next === undefined) return;
    setDirection(next > floor ? 'up' : 'down');
    setNotice(`Travelling ${next > floor ? 'up' : 'down'} to floor ${floorName(next)}`);
  }, [requests, floor, direction, door, blocked]);

  useEffect(() => {
    if (blocked || direction === 'idle') return;
    timer.current = setTimeout(() => {
      const nextFloor = floor + (direction === 'up' ? 1 : -1);
      if (nextFloor < MIN_FLOOR || nextFloor > MAX_FLOOR) { setDirection('idle'); log('Travel boundary reached', 'warn'); return; }
      setFloor(nextFloor);
      const isStop = requests.includes(nextFloor);
      if (isStop) {
        setRequests(prev => prev.filter(x => x !== nextFloor));
        setInside(prev => prev.filter(x => x !== nextFloor));
        setArrivalRequest(current => current?.floor === nextFloor ? { ...current, arrived: true } : current);
        setDirection('idle'); setDoor('open'); setDoorSeconds(5);
        log(`Arrived at floor ${floorName(nextFloor)}. Doors opened.`, 'ok');
        setNotice(`Arrived at floor ${floorName(nextFloor)}`);
      } else if (!requests.some(request => direction === 'up' ? request > nextFloor : request < nextFloor)) {
        setDirection('idle');
      }
    }, 900);
    return () => clearTimeout(timer.current);
  }, [floor, direction, requests, blocked]);

  function addPassenger() {
    if (blocked || door !== 'open') { setNotice('Passengers can enter only when doors are open and lift is available'); return; }
    if (capacity.availableSpaces === 0) { setNotice('Overload limit would be exceeded'); log('Passenger entry denied: capacity limit', 'bad'); return; }
    setPassengers(p => p+1); setWeight(w => w+75); log('Passenger entered (simulated 75 kg)', 'info');
  }
  function removePassenger() {
    if (passengers === 0) return;
    setPassengers(p => p-1); setWeight(w => Math.max(0,w-75)); log('Passenger exited (simulated 75 kg)', 'info');
  }
  function chooseDestination(target) {
    if (blocked) return;
    if (door !== 'closed') { setNotice('Close the doors before selecting a cabin destination'); return; }
    addRequest(target, 'Cabin');
    setInside(prev => prev.includes(target) ? prev : [...prev, target]);
  }
  const overload = capacity.availableSpaces === 0;

  return <div className="app-shell">
    <header className="topbar"><div className="brand"><div className="brand-icon"><Activity size={22}/></div><div><h1>Lift Operation System</h1><p>Interactive elevator control & safety simulation</p></div></div><div className={`status-pill ${blocked ? 'danger' : direction !== 'idle' ? 'moving' : 'ready'}`}><span className="pulse"/>{status}</div></header>
    <div className={`system-banner ${blocked ? 'banner-danger' : direction !== 'idle' ? 'banner-moving' : ''}`} role="status" aria-live="polite"><span className="banner-indicator"/><div><b>{notice}</b><p>{blocked ? 'Passenger operation is disabled. Resolve the active safety or power condition before resuming.' : door !== 'closed' ? 'Close the doors to choose a destination floor.' : 'Choose a floor or manage pending stops from the request queue.'}</p></div></div>
    <main className="layout">
      <section className="main-column">
        <div className="overview-grid">
          <div className="panel current-panel"><div className="panel-label">CURRENT FLOOR</div><div className="floor-display">{floorName(floor)}</div><div className="floor-caption">{floor === 0 ? 'Ground floor' : `Floor ${floor}`}</div><div className="direction-indicator">{direction === 'up' ? <ArrowUp/> : direction === 'down' ? <ArrowDown/> : <span>—</span>}<b>{direction === 'idle' ? 'Stationary' : direction === 'up' ? 'Ascending' : 'Descending'}</b></div></div>
          <div className="panel metrics-panel"><div className="panel-heading"><h2>Lift status</h2><Gauge size={18}/></div><div className="metric-row"><span>Door state</span><b>{door.toUpperCase()}</b></div><div className="metric-row"><span>Queued stops</span><b>{requests.length}</b></div><div className="metric-row"><span>Request ETA{arrivalRequest ? ` · Floor ${floorName(arrivalRequest.floor)}` : ''}</span><b>{arrivalText}</b></div><div className="metric-row"><span>Passenger count</span><b>{passengers} / {MAX_PASSENGERS}</b></div><div className="metric-row"><span>Available spaces</span><b>{capacity.availableSpaces}</b></div><div className="metric-row"><span>Current load</span><b className={overload ? 'danger-text' : ''}>{weight} kg</b></div><div className="metric-row"><span>Remaining weight</span><b>{capacity.remainingWeightKg} kg</b></div><div className="capacity-track"><div style={{width:`${Math.min(100,weight/MAX_WEIGHT*100)}%`}}/></div></div>
        </div>
        <div className="panel floors-panel"><div className="panel-heading"><div><h2>Floor selection</h2><p>{blocked?'Unavailable while a safety or power condition is active':door!=='closed'?'Close the doors before selecting a floor':'Select a destination floor (G–10)'}</p></div><span className="small-tag">11 FLOORS</span></div><div className="floor-grid">{Array.from({length:11},(_,i)=>i).reverse().map(f=><button key={f} className={`floor-button ${f===floor?'current':''} ${requests.includes(f)?'queued':''}`} onClick={()=>chooseDestination(f)} disabled={blocked || door !== 'closed' || f===floor}><span>{floorName(f)}</span>{f===floor?<small>HERE</small>:requests.includes(f)?<small>QUEUED</small>:null}</button>)}</div><div className="floor-help"><span><i className="dot current-dot"/> Current floor</span><span><i className="dot queued-dot"/> Queued stop</span><span><i className="dot"/> Available</span></div></div>
        <div className="panel doors-panel"><div className="panel-heading"><div><h2>Door operation</h2><p>Automatic dwell: {doorSeconds}s remaining when open</p></div>{door==='open'?<DoorOpen className="door-icon open"/>:<DoorClosed className="door-icon"/>}</div><div className={`door-visual ${door}`}><div className="door-leaf left"/><div className="door-center"><span>{door==='open'?'DOORS OPEN':door==='closed'?'DOORS CLOSED':'DOOR STATE'}</span></div><div className="door-leaf right"/></div><div className="button-row"><button className="secondary-button" onClick={openDoors} disabled={blocked || direction!=='idle' || door==='open'}><DoorOpen size={17}/> Open doors</button><button className="primary-button" onClick={closeDoors} disabled={blocked || door==='closed'}><DoorClosed size={17}/> Close doors</button></div><div className={`sensor-line ${obstruction?'sensor-alert':''}`}><span className="sensor-light"/>{obstruction?'Obstruction detected — doors held open':'Door safety sensor clear'}</div></div>
      </section>
      <aside className="side-column">
        <div className="panel queue-panel"><div className="panel-heading"><div><h2>Request queue</h2><p>{sortedRequests.length} pending {sortedRequests.length===1?'stop':'stops'}</p></div><button className="text-button" onClick={clearRequests} disabled={!sortedRequests.length}>Clear all</button></div>{sortedRequests.length?<div className="queue-list">{sortedRequests.map((r,i)=>{const waitSeconds=requestWaitTimes.get(r);const waitText=blocked?'Unavailable':waitSeconds===null?'Calculating':`Est. wait ~${Math.ceil(waitSeconds)} sec`;return <div className="queue-item" key={r}><span className="queue-number">{i+1}</span><b>Floor {floorName(r)}</b><span className="queue-state">{waitText}</span><button className="queue-remove" onClick={()=>cancelRequest(r)} aria-label={`Remove floor ${floorName(r)} from queue`} title="Remove stop"><X size={15}/></button></div>})}</div>:<div className="empty-state">No pending requests<br/><small>Choose a floor to add a stop</small></div>}</div>
        <div className="panel controls-panel"><div className="panel-heading"><div><h2>Safety controls</h2><p>Simulation-only operator controls</p></div><ShieldAlert size={18}/></div><button className={`control-button ${emergency?'active-danger':''}`} onClick={toggleEmergency}><span className="control-symbol danger-symbol"><Power size={17}/></span><span><b>{emergency?'Release emergency stop':'Emergency stop'}</b><small>{emergency?'Normal service remains suspended until checked':'Suspend normal movement'}</small></span></button><button className={`control-button ${fireAlarm?'active-danger':''}`} onClick={toggleFire}><span className="control-symbol danger-symbol"><Bell size={17}/></span><span><b>{fireAlarm?'Clear fire alarm':'Fire alarm simulation'}</b><small>Disable passenger operation</small></span></button><button className={`control-button ${maintenance?'active-warn':''}`} onClick={()=>{setMaintenance(v=>!v);setDirection('idle');setDoor('open');setNotice(!maintenance?'Maintenance mode enabled':'Maintenance mode disabled');log(!maintenance?'Maintenance mode enabled':'Maintenance mode disabled','warn')}}><span className="control-symbol warn-symbol"><Wrench size={17}/></span><span><b>{maintenance?'Exit maintenance mode':'Maintenance mode'}</b><small>Block normal passenger requests</small></span></button><button className={`control-button ${!power?'active-danger':''}`} onClick={()=>{setPower(v=>!v);setDirection('idle');setDoor('open');setNotice(!power?'Power restored — inspection required':'Power failure simulated');log(!power?'Power restored':'Power failure simulated','warn')}}><span className="control-symbol"><Power size={17}/></span><span><b>{power?'Simulate power failure':'Restore power'}</b><small>Power availability state</small></span></button><button className="control-button" onClick={toggleObstruction}><span className="control-symbol warn-symbol"><DoorClosed size={17}/></span><span><b>{obstruction?'Clear door obstruction':'Simulate door obstruction'}</b><small>Test door safety sensor</small></span></button></div>
        <div className="panel passenger-panel"><div className="panel-heading"><div><h2>Passenger simulation</h2><p>Each passenger is estimated at 75 kg</p></div><span className={`capacity-status ${capacity.isLimited ? 'limited' : 'available'}`} role="status" aria-live="polite">{capacity.isLimited ? 'Limited capacity' : 'Capacity available'}</span></div><div className="passenger-count"><b>{passengers}</b><span>passengers onboard · {capacity.availableSpaces} spaces available</span></div><div className="button-row"><button className="secondary-button" onClick={addPassenger} disabled={blocked || door!=='open' || overload}>+ Enter</button><button className="secondary-button" onClick={removePassenger} disabled={passengers===0}>− Exit</button></div><p className="micro-note">Capacity: {MAX_PASSENGERS} people / {MAX_WEIGHT} kg. For demonstration only.</p></div>
      </aside>
    </main>
    <section className="bottom-grid"><div className="panel log-panel"><div className="panel-heading"><div><h2>Activity log</h2><p>Latest system events</p></div><button className="icon-button" title="Clear log" aria-label="Clear activity log" onClick={()=>setLogs([])}><RotateCcw size={16}/></button></div><div className="log-list">{logs.map((item,i)=><div className="log-entry" key={i}><time>{item.time}</time><span className={`log-dot ${item.type}`}/><p>{item.message}</p></div>)}</div></div></section>
    <footer><span>Lift Operation System · Frontend simulation</span><button onClick={resetSystem}><RotateCcw size={14}/> Reset simulation</button></footer>
  </div>;
}
