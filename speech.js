// Web Speech API 래퍼 (STT + TTS)
export class Speech {
  constructor() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      alert("이 브라우저는 음성인식을 지원하지 않아요. Chrome을 사용해주세요!");
      return;
    }

    this.recognition = new SR();
    this.recognition.lang = "ko-KR";
    this.recognition.continuous = true;
    this.recognition.interimResults = true;

    this.synth = window.speechSynthesis;
    this.voice = null;
    this.loadVoice();

    this.onResult = null;
    this.onEnd = null;
    this.onError = null;
    this.isListening = false;

    this.recognition.onresult = (e) => {
      const last = e.results[e.results.length - 1];
      const transcript = last[0].transcript.trim();
      if (this.onResult) this.onResult(transcript, last.isFinal);
    };

    this.recognition.onend = () => {
      this.isListening = false;
      if (this.onEnd) this.onEnd();
    };

    this.recognition.onerror = (e) => {
      this.isListening = false;
      if (this.onError) this.onError(e.error);
    };
  }

  loadVoice() {
    const pick = () => {
      const voices = this.synth.getVoices();
      this.voice =
        voices.find((v) => v.lang === "ko-KR" && v.name.includes("Yuna")) ||
        voices.find((v) => v.lang === "ko-KR") ||
        voices[0];
    };
    pick();
    this.synth.onvoiceschanged = pick;
  }

  start() {
    if (this.isListening) return;
    try {
      this.recognition.start();
      this.isListening = true;
    } catch (e) {
      console.warn("recognition start failed:", e.message);
    }
  }

  stop() {
    if (!this.isListening) return;
    try {
      this.recognition.stop();
    } catch {}
    this.isListening = false;
  }

  abort() {
    try {
      this.recognition.abort();
    } catch {}
    this.isListening = false;
  }

  speak(text, onEnd) {
    this.synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "ko-KR";
    utter.rate = 1.05;
    utter.pitch = 1.15;
    utter.volume = 1;
    if (this.voice) utter.voice = this.voice;
    utter.onend = () => onEnd && onEnd();
    utter.onerror = () => onEnd && onEnd();
    this.synth.speak(utter);
  }

  stopSpeaking() {
    this.synth.cancel();
  }
}

// 마이크 오디오 분석기 (Canvas 파형용)
export async function createMicAnalyser() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 256;
  source.connect(analyser);
  return { analyser, stream, audioCtx };
}

// TTS용 가짜 analyser (speechSynthesis는 오디오 접근 불가 → 애니메이션으로 대체)
export function createFakeAnalyser() {
  const bufferLength = 128;
  const data = new Uint8Array(bufferLength);
  let t = 0;
  return {
    frequencyBinCount: bufferLength,
    getByteFrequencyData(arr) {
      t += 0.1;
      for (let i = 0; i < bufferLength; i++) {
        arr[i] = Math.max(
          0,
          Math.min(
            255,
            128 +
              Math.sin(t + i * 0.15) * 60 +
              Math.sin(t * 1.7 + i * 0.3) * 40 +
              (Math.random() - 0.5) * 30
          )
        );
      }
    },
  };
}
