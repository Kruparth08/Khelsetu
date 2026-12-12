const EVENT_SYNC_CHANNEL = 'khelsetu_events_sync';
const EVENT_SYNC_STORAGE_KEY = 'khelsetu_events_updated_at';
const EVENT_SYNC_DOM_EVENT = 'khelsetu:events-updated';

export function notifyEventsUpdated() {
  const stamp = String(Date.now());
  try {
    window.dispatchEvent(new CustomEvent(EVENT_SYNC_DOM_EVENT, { detail: stamp }));
  } catch {
    // Ignore in non-browser environments
  }
  try {
    localStorage.setItem(EVENT_SYNC_STORAGE_KEY, stamp);
  } catch {
    // Ignore storage quota errors
  }
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(EVENT_SYNC_CHANNEL);
      ch.postMessage({ updatedAt: stamp });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribeEventsUpdated(callback) {
  const handleDom = () => callback();
  const handleFocus = () => callback();
  const handleStorage = (e) => {
    if (e.key === EVENT_SYNC_STORAGE_KEY) callback();
  };

  window.addEventListener(EVENT_SYNC_DOM_EVENT, handleDom);
  window.addEventListener('focus', handleFocus);
  window.addEventListener('storage', handleStorage);

  let channel = null;
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(EVENT_SYNC_CHANNEL);
      channel.onmessage = () => callback();
    }
  } catch {
    channel = null;
  }

  return () => {
    window.removeEventListener(EVENT_SYNC_DOM_EVENT, handleDom);
    window.removeEventListener('focus', handleFocus);
    window.removeEventListener('storage', handleStorage);
    if (channel) {
      channel.close();
    }
  };
}
