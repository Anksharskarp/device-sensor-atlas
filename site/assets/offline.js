const indicator = document.getElementById('offline');
const script = new URL('../sw.js', import.meta.url);

async function prepare() {
  indicator.textContent = 'Preparing offline access…';
  try {
    const registration = await navigator.serviceWorker.register(script);
    const worker = registration.active || registration.installing || registration.waiting;
    if (!worker) throw new Error();
    function update() {
      if (worker.state === 'activated') indicator.textContent = 'Ready offline';
      if (worker.state === 'redundant') indicator.textContent = 'Offline copy unavailable';
    }
    worker.addEventListener('statechange', update);
    update();
  } catch {
    indicator.textContent = 'Offline copy unavailable';
  }
}

if ('serviceWorker' in navigator) prepare();
else indicator.textContent = 'Offline access unsupported';
