import * as Speech from 'expo-speech';

// La voix de Tiloo : toujours la même voix chaleureuse, en français.
export function speak(text: string, opts: { onDone?: () => void } = {}) {
  Speech.stop();
  Speech.speak(text.replace(/[«»]/g, ''), { language: 'fr-FR', pitch: 1.25, rate: 0.92, onDone: opts.onDone, onStopped: opts.onDone });
}
export const stopSpeaking = () => Speech.stop();
