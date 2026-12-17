// Короткий звуковий сигнал без аудіофайлу (Web Audio API).
// Браузер дозволяє звук лише після дії користувача, тому unlockSound() викликаємо з кліку.
let context = null;

export function unlockSound() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return false;
  context ??= new AudioContext();
  context.resume();
  return true;
}

export function playBeep() {
  if (!context || context.state !== 'running') return;
  [0, 0.3].forEach((offset) => {
    const start = context.currentTime + offset;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = 880;
    oscillator.connect(gain);
    gain.connect(context.destination);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.3, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    oscillator.start(start);
    oscillator.stop(start + 0.25);
  });
}
