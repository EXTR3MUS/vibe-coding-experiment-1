const HOURS = 24;
const HOUR_HEIGHT = 40; // px per hour (matches --hour-height in CSS)
const SNAP_MINUTES = 15; // snap to 15-min increments

const hoursColumn = document.getElementById('hoursColumn');
const timeline = document.getElementById('timeline');
const addEventBtn = document.getElementById('addEventBtn');
const clearBtn = document.getElementById('clearBtn');

let events = [];
let idCounter = 1;

function renderHours() {
  for (let h = 0; h < HOURS; h++) {
    const label = document.createElement('div');
    label.className = 'hour-label';
    label.textContent = `${String(h).padStart(2,'0')}:00`;
    hoursColumn.appendChild(label);

    const row = document.createElement('div');
    row.className = 'hour-row';

    // create 4 segments (each 15 minutes) so grid is visible
    for (let s = 0; s < 4; s++) {
      const seg = document.createElement('div');
      seg.className = 'segment' + (s === 0 ? ' hour-top' : '');
      row.appendChild(seg);
    }

    timeline.appendChild(row);
  }
  timeline.style.height = `${HOUR_HEIGHT * HOURS}px`;
}

// convert minutes <-> px taking HOUR_HEIGHT into account (HOUR_HEIGHT px = 60 minutes)
function minutesToPx(min) { return (min * HOUR_HEIGHT) / 60; }
function pxToMinutes(px) { return Math.round((px * 60) / HOUR_HEIGHT); }

function snapMinutes(min) {
  return Math.max(0, Math.min(HOURS * 60 - 15, Math.round(min / SNAP_MINUTES) * SNAP_MINUTES));
}

function createEvent(title, startMin, durationMin) {
  const eid = idCounter++;
  const wrap = document.createElement('div');
  wrap.className = 'event';
  wrap.dataset.id = eid;
  wrap.style.top = `${minutesToPx(startMin)}px`;
  wrap.style.height = `${Math.max(15, minutesToPx(durationMin))}px`;

  const left = document.createElement('div');
  left.innerHTML = `<div class="title">${title}</div><div class="meta">${formatTime(startMin)} • ${durationMin} min</div>`;

  const del = document.createElement('button');
  del.className = 'delete';
  del.textContent = '✕';
  del.title = 'Delete';

  // resize handle
  const handle = document.createElement('div');
  handle.className = 'resize-handle';
  handle.title = 'Drag to resize';

  wrap.appendChild(left);
  wrap.appendChild(del);
  wrap.appendChild(handle);
  timeline.appendChild(wrap);

  const ev = { id: eid, title, start: startMin, duration: durationMin, el: wrap };
  events.push(ev);

  del.addEventListener('click', (e) => {
    e.stopPropagation();
    removeEvent(eid);
  });

  makeDraggable(ev);
  makeResizable(ev, handle);
  updateEventMeta(ev);
  return ev;
}

function updateEventMeta(ev) {
  const meta = ev.el.querySelector('.meta');
  if (meta) meta.textContent = `${formatTime(ev.start)} • ${ev.duration} min`;
}

function removeEvent(id) {
  const idx = events.findIndex(x => x.id === id);
  if (idx >= 0) {
    const ev = events[idx];
    ev.el.remove();
    events.splice(idx, 1);
  }
}

function formatTime(mins) {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}

function makeDraggable(ev) {
  const el = ev.el;
  let startY = 0;
  let startTop = 0;
  let pointerId = null;

  el.addEventListener('pointerdown', (e) => {
    // avoid starting drag when clicking delete or resize handle
    if (e.target.closest('.delete') || e.target.closest('.resize-handle')) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    pointerId = e.pointerId;
    startY = e.clientY;
    startTop = parseInt(el.style.top, 10) || 0;
    el.classList.add('dragging');
  });

  el.addEventListener('pointermove', (e) => {
    if (pointerId !== e.pointerId) return;
    const dy = e.clientY - startY;
    let newTop = startTop + dy;
    const maxTop = timeline.clientHeight - el.offsetHeight;
    newTop = Math.max(0, Math.min(maxTop, newTop));

    // snap live while moving: px -> minutes -> snap -> px
    const mins = Math.max(0, pxToMinutes(newTop));
    const snappedMin = snapMinutes(mins);
    const snappedPx = minutesToPx(snappedMin);

    el.style.top = `${snappedPx}px`;

    // update model live and meta
    ev.start = snappedMin;
    updateEventMeta(ev);
  });

  el.addEventListener('pointerup', (e) => {
    if (pointerId !== e.pointerId) return;
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    el.classList.remove('dragging');
    // final snap already applied during move; ensure consistency
    const topPx = parseInt(el.style.top, 10) || 0;
    const snappedMin = snapMinutes(pxToMinutes(topPx));
    el.style.top = `${minutesToPx(snappedMin)}px`;
    ev.start = snappedMin;
    updateEventMeta(ev);
  });

  el.addEventListener('pointercancel', (e) => {
    if (pointerId !== e.pointerId) return;
    try { el.releasePointerCapture(pointerId); } catch (_) {}
    pointerId = null;
    el.classList.remove('dragging');
    // ensure model reflects current snapped position
    const topPx = parseInt(el.style.top, 10) || 0;
    const snappedMin = snapMinutes(pxToMinutes(topPx));
    el.style.top = `${minutesToPx(snappedMin)}px`;
    ev.start = snappedMin;
    updateEventMeta(ev);
  });

  // also allow double-click on an event to edit title (simple prompt)
  el.addEventListener('dblclick', () => {
    const newTitle = prompt('Edit title', ev.title);
    if (newTitle !== null) {
      ev.title = newTitle.trim() || ev.title;
      el.querySelector('.title').textContent = ev.title;
    }
  });
}

function makeResizable(ev, handle) {
  const el = ev.el;
  let pointerId = null;
  let startY = 0;
  let startHeightPx = 0;

  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    pointerId = e.pointerId;
    startY = e.clientY;
    startHeightPx = el.offsetHeight;
    el.classList.add('dragging');
  });

  handle.addEventListener('pointermove', (e) => {
    if (pointerId !== e.pointerId) return;
    const dy = e.clientY - startY;
    let newHeight = startHeightPx + dy;
    const topPx = parseInt(el.style.top, 10) || 0;
    // restrict so event doesn't grow beyond timeline
    const maxHeightPx = timeline.clientHeight - topPx;
    newHeight = Math.max(minutesToPx(15), Math.min(maxHeightPx, newHeight));

    // snap live while resizing: convert px -> minutes -> snap -> px
    const mins = Math.max(15, pxToMinutes(newHeight));
    const snappedMin = Math.round(mins / SNAP_MINUTES) * SNAP_MINUTES;
    ev.duration = snappedMin; // update model live
    el.style.height = `${minutesToPx(snappedMin)}px`;
    updateEventMeta(ev);
  });

  handle.addEventListener('pointerup', (e) => {
    if (pointerId !== e.pointerId) return;
    try { handle.releasePointerCapture(pointerId); } catch(_) {}
    pointerId = null;
    el.classList.remove('dragging');
    // final snap already applied during move; ensure consistency
    const heightPx = el.offsetHeight;
    const minutes = Math.max(15, pxToMinutes(heightPx));
    const snappedMin = Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
    ev.duration = snappedMin;
    el.style.height = `${minutesToPx(snappedMin)}px`;
    updateEventMeta(ev);
  });

  handle.addEventListener('pointercancel', (e) => {
    if (pointerId !== e.pointerId) return;
    try { handle.releasePointerCapture(pointerId); } catch(_) {}
    pointerId = null;
    el.classList.remove('dragging');
    // ensure meta reflects current duration
    const heightPx = el.offsetHeight;
    const minutes = Math.max(15, pxToMinutes(heightPx));
    ev.duration = Math.round(minutes / SNAP_MINUTES) * SNAP_MINUTES;
    el.style.height = `${minutesToPx(ev.duration)}px`;
    updateEventMeta(ev);
  });
}

// double-click on timeline to add at position
timeline.addEventListener('dblclick', (e) => {
  const rect = timeline.getBoundingClientRect();
  const y = e.clientY - rect.top + timeline.scrollTop;
  const minutes = snapMinutes(pxToMinutes(y));
  const title = prompt('Event title', 'New event');
  if (title === null) return;
  const durStr = prompt('Duration in minutes (e.g. 60)', '60');
  const duration = Math.max(15, parseInt(durStr) || 60);
  createEvent(title.trim() || 'Untitled', minutes, duration);
});

addEventBtn.addEventListener('click', () => {
  const title = prompt('Event title', 'New event');
  if (title === null) return;
  const hourStr = prompt('Start hour (0-23)', '9');
  const startHour = Math.max(0, Math.min(23, parseInt(hourStr) || 9));
  const minuteStr = prompt('Start minute (0,15,30,45)', '00');
  const minute = Math.max(0, Math.min(59, parseInt(minuteStr) || 0));
  const durStr = prompt('Duration in minutes', '60');
  const duration = Math.max(15, parseInt(durStr) || 60);
  const start = snapMinutes(startHour * 60 + minute);
  createEvent(title.trim() || 'Untitled', start, duration);
});

clearBtn.addEventListener('click', () => {
  if (!confirm('Clear all events?')) return;
  events.slice().forEach(e => removeEvent(e.id));
});

// initialize
renderHours();

// example events (times remain in minutes)
createEvent('Morning meeting', 9 * 60, 60);
createEvent('Workout', 7 * 60 + 30, 45);
createEvent('Deep work', 13 * 60, 120);
