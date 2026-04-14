// Claude API 클라이언트 (서버 프록시 경유)
export async function askClaude(message) {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });

  if (!res.ok) {
    throw new Error("AI 응답 실패");
  }

  const data = await res.json();
  return data.reply;
}
