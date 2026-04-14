import { Waveform } from "./waveform.js";
import { Speech, createMicAnalyser, createFakeAnalyser } from "./speech.js";
import { askClaude } from "./claude.js";

const canvas = document.getElementById("waveform");
const statusPill = document.getElementById("statusPill");
const statusText = document.getElementById("statusText");
const userBubble = document.getElementById("userBubble");
const userText = document.getElementById("userText");
const aiBubble = document.getElementById("aiBubble");
const aiText = document.getElementById("aiText");
const startBtn = document.getElementById("startBtn");
const hint = document.getElementById("hint");

const WAKE_WORDS = ["비서야", "비서", "비써야", "bisseoya"];
const END_WORDS = ["종료", "꺼져", "잘게", "잘 자", "잘자"];
const SILENCE_MS = 5000;

const waveform = new Waveform(canvas);
const speech = new Speech();

let state = "IDLE";
let silenceTimer = null;
let micAnalyser = null;
let finalTranscriptBuffer = "";

function setStatus(label, cls = "") {
  statusText.textContent = label;
  statusPill.className = "status-pill " + cls;
}

function showBubble(el, text) {
  el.querySelector("p").textContent = text;
  el.classList.add("show");
}

function hideBubble(el) {
  el.classList.remove("show");
}

function clearSilenceTimer() {
  if (silenceTimer) {
    clearTimeout(silenceTimer);
    silenceTimer = null;
  }
}

function startSilenceTimer() {
  clearSilenceTimer();
  silenceTimer = setTimeout(() => {
    console.log("⏰ 5초 침묵 → IDLE");
    goIdle();
  }, SILENCE_MS);
}

function containsAny(text, words) {
  const lower = text.toLowerCase().replace(/\s/g, "");
  return words.some((w) => lower.includes(w.toLowerCase().replace(/\s/g, "")));
}

function goIdle() {
  state = "IDLE";
  waveform.setState("IDLE");
  waveform.setAnalyser(null);
  setStatus('"비서야" 하고 불러줘', "");
  hint.classList.remove("hidden");
  clearSilenceTimer();
  finalTranscriptBuffer = "";
  // IDLE에서도 wake word를 듣기 위해 recognition은 계속 돌림
}

function goWake() {
  state = "WAKE";
  waveform.setState("WAKE");
  setStatus("반가워! 듣고 있어", "active");
  hint.classList.add("hidden");
  hideBubble(userBubble);
  hideBubble(aiBubble);

  // 인사 TTS
  const greetings = ["네, 부르셨어요?", "응, 말해봐!", "무엇을 도와드릴까요?"];
  const greet = greetings[Math.floor(Math.random() * greetings.length)];
  speech.speak(greet, () => {
    goListening();
  });
  waveform.setAnalyser(createFakeAnalyser());
}

async function goListening() {
  state = "LISTENING";
  waveform.setState("LISTENING");
  setStatus("듣는 중...", "active");

  if (!micAnalyser) {
    try {
      const { analyser } = await createMicAnalyser();
      micAnalyser = analyser;
    } catch (e) {
      console.warn("mic analyser 실패:", e);
    }
  }
  waveform.setAnalyser(micAnalyser);

  finalTranscriptBuffer = "";
  startSilenceTimer();
}

async function goThinking(userMessage) {
  state = "THINKING";
  waveform.setState("THINKING");
  waveform.setAnalyser(null);
  setStatus("생각 중...", "thinking");
  clearSilenceTimer();

  try {
    const reply = await askClaude(userMessage);
    goSpeaking(reply);
  } catch (e) {
    console.error(e);
    goSpeaking("미안해, 지금 답을 못 찾겠어. 다시 한 번 말해줄래?");
  }
}

function goSpeaking(text) {
  state = "SPEAKING";
  waveform.setState("SPEAKING");
  waveform.setAnalyser(createFakeAnalyser());
  setStatus("말하는 중...", "active");
  showBubble(aiBubble, text);

  speech.speak(text, () => {
    // 말하기 끝나면 다시 듣기로
    if (state === "SPEAKING") {
      goListening();
    }
  });
}

// Speech recognition 이벤트
speech.onResult = (transcript, isFinal) => {
  console.log(`[${state}] ${isFinal ? "FINAL" : "interim"}:`, transcript);

  // IDLE 상태: wake word 감지만
  if (state === "IDLE") {
    if (containsAny(transcript, WAKE_WORDS)) {
      goWake();
    }
    return;
  }

  // WAKE/THINKING/SPEAKING 상태: 무시
  if (state !== "LISTENING") return;

  // LISTENING 상태
  if (transcript.length > 0) {
    showBubble(userBubble, transcript);
    startSilenceTimer(); // 말하는 중에는 타이머 리셋
  }

  // 종료 단어 체크
  if (containsAny(transcript, END_WORDS)) {
    speech.speak("안녕! 또 불러줘.", () => {
      goIdle();
    });
    state = "SPEAKING";
    waveform.setState("SPEAKING");
    return;
  }

  // FINAL 결과면 Claude에게 질문
  if (isFinal && transcript.trim().length > 0) {
    finalTranscriptBuffer = transcript.trim();
    goThinking(finalTranscriptBuffer);
  }
};

speech.onEnd = () => {
  // recognition이 끝나면 자동 재시작 (브라우저가 종종 끊음)
  if (state !== "THINKING" && state !== "SPEAKING") {
    setTimeout(() => speech.start(), 200);
  } else {
    // THINKING/SPEAKING 중에도 곧 다시 시작하게
    setTimeout(() => {
      if (state === "IDLE" || state === "LISTENING") speech.start();
    }, 300);
  }
};

speech.onError = (err) => {
  console.warn("STT 오류:", err);
  if (err === "not-allowed") {
    setStatus("마이크 권한이 필요해요", "");
    return;
  }
  setTimeout(() => {
    if (state !== "THINKING" && state !== "SPEAKING") speech.start();
  }, 500);
};

// 시작 버튼
startBtn.addEventListener("click", async () => {
  try {
    // 마이크 권한 미리 요청
    const { analyser } = await createMicAnalyser();
    micAnalyser = analyser;
  } catch (e) {
    alert("마이크 권한을 허용해주세요!");
    return;
  }
  startBtn.classList.add("hidden");
  speech.start();
  goIdle();
});
