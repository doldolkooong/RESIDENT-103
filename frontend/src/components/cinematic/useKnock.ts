import { useEffect } from 'react';
import { useSettingsStore } from '@/stores/settingsStore';

// 짧은 잡음에 문짝의 울림만 남긴다. 화면 효과를 줄인 경우 자막만 표시한다.
export function useKnock(sound?: 'double' | 'single') {
  const reduceEffects = useSettingsStore((state) => state.reduceEffects);

  useEffect(() => {
    if (!sound || reduceEffects || !window.AudioContext) return;
    const context = new AudioContext();
    const noise = context.createBuffer(1, Math.ceil(context.sampleRate * 0.18), context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) {
      samples[i] = (Math.random() * 2 - 1) * Math.exp((-6 * i) / samples.length);
    }
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 480;
    filter.Q.value = 8;
    const gain = context.createGain();
    gain.gain.value = 0.23;
    filter.connect(gain).connect(context.destination);

    for (const offset of sound === 'double' ? [0, 0.32] : [0]) {
      const hit = context.createBufferSource();
      hit.buffer = noise;
      hit.connect(filter);
      hit.start(context.currentTime + offset);
    }
    return () => {
      void context.close();
    };
  }, [sound, reduceEffects]);
}
