const { createApp, ref, computed, watch } = Vue;

createApp({
	setup() {
		const TOTAL_MIN = 24 * 60;
		const events = ref(JSON.parse(localStorage.getItem('dayEvents') || '[]'));

		const hours = computed(() => Array.from({ length: 24 }, (_, i) => i));

		watch(events, (v) => {
			localStorage.setItem('dayEvents', JSON.stringify(v));
		}, { deep: true });

		function hLabel(h) {
			const hh = h % 24;
			const suffix = hh < 12 ? 'AM' : 'PM';
			const display = (hh % 12) === 0 ? 12 : (hh % 12);
			return `${display}:00 ${suffix}`;
		}

		function formatEventTime(ev) {
			const start = minutesToTime(ev.start);
			const end = minutesToTime(ev.start + ev.duration);
			return `${start} — ${end}`;
		}

		function minutesToTime(mins) {
			mins = ((mins % TOTAL_MIN) + TOTAL_MIN) % TOTAL_MIN;
			const h = Math.floor(mins / 60);
			const m = mins % 60;
			const hh = (h % 12) === 0 ? 12 : (h % 12);
			const suffix = h < 12 ? 'AM' : 'PM';
			return `${hh}:${String(m).padStart(2, '0')} ${suffix}`;
		}

		function addEvent() {
			const defaultStart = 9 * 60;
			events.value.push({
				id: Date.now() + Math.random(),
				title: 'New event',
				start: defaultStart,
				duration: 60
			});
		}

		function clearEvents() {
			events.value = [];
		}

		function eventStyle(ev) {
			const topPct = (ev.start / TOTAL_MIN) * 100;
			const heightPct = (ev.duration / TOTAL_MIN) * 100;
			return {
				top: topPct + '%',
				height: heightPct + '%'
			};
		}

		function onDblClick(e) {
			const el = e.currentTarget;
			const rect = el.getBoundingClientRect();
			const y = e.clientY - rect.top;
			const pct = Math.max(0, Math.min(1, y / rect.height));
			let mins = Math.round(pct * TOTAL_MIN / 15) * 15; // snap to 15min
			if (mins + 30 > TOTAL_MIN) mins = TOTAL_MIN - 30;
			events.value.push({
				id: Date.now() + Math.random(),
				title: 'New event',
				start: mins,
				duration: 30
			});
		}

		function removeEvent(id) {
			events.value = events.value.filter(e => e.id !== id);
		}

		return {
			hours,
			events,
			hLabel,
			addEvent,
			clearEvents,
			onDblClick,
			eventStyle,
			formatEventTime,
			removeEvent
		};
	}
}).mount('#app');
