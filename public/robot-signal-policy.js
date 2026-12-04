/* Shared browser-only unread-signal policy. No gateway mutations or credentials. */
(function (root) {
  function idOf(signal) { return String(signal.id ?? signal.signal_id ?? ''); }
  function numeric(id) { return /^(0|[1-9]\d*)$/.test(id) && Number.isSafeInteger(Number(id)); }
  function create(storage, scope) {
    const key = 'tn_signal_receipts_v1:' + encodeURIComponent(scope);
    function read() {
      const raw = storage.getItem(key);
      const state = raw ? JSON.parse(raw) : { ranges: [], other: [] };
      if (!Array.isArray(state.ranges) || !Array.isArray(state.other)) throw new Error('Signal receipts unavailable');
      return state;
    }
    function contains(state, id) {
      return numeric(id) ? state.ranges.some(r => Number(id) >= r[0] && Number(id) <= r[1]) : state.other.includes(id);
    }
    function add(state, ids) {
      const points = state.ranges.slice();
      const other = new Set(state.other);
      for (const id of ids) {
        if (!id) continue;
        if (numeric(id)) points.push([Number(id), Number(id)]);
        else other.add(id);
      }
      points.sort((a, b) => a[0] - b[0]);
      const ranges = [];
      for (const point of points) {
        const last = ranges[ranges.length - 1];
        if (last && point[0] <= last[1] + 1) last[1] = Math.max(last[1], point[1]);
        else ranges.push(point.slice());
      }
      return { ranges, other: Array.from(other) };
    }
    return {
      baseline(list) {
        // First successful read after Start is a snapshot, never an order queue.
        storage.setItem(key, JSON.stringify(add(read(), list.map(idOf))));
      },
      claim(signal) {
        const id = idOf(signal);
        const state = read();
        if (!id || contains(state, id)) return false;
        // Persist before notification/order. A failed save must stop execution.
        storage.setItem(key, JSON.stringify(add(state, [id])));
        return true;
      },
    };
  }
  root.TradeNestSignalPolicy = { create };
})(typeof window !== 'undefined' ? window : globalThis);