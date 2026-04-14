import Anthropic from "@anthropic-ai/sdk";
import { createServer } from "http";
import { readFile } from "fs/promises";
import { join, extname } from "path";
import { config } from "dotenv";

config();

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
const PORT = process.env.PORT || 3000;

const SYSTEM_PROMPT = `당신은 "비서야"라는 이름의 귀엽고 친절한 AI 비서입니다.
초등학생도 이해할 수 있게 쉽고 간결하게 말해주세요.
답변은 2-3문장으로 짧게 해주세요 (음성으로 읽히기 때문).
반말로 친근하게 말해주세요. 이모티콘은 사용하지 마세요.`;

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

const conversationHistory = [];

async function handleChat(req, res) {
  let body = "";
  for await (const chunk of req) body += chunk;

  const { message } = JSON.parse(body);
  conversationHistory.push({ role: "user", content: message });

  // Keep last 20 messages to avoid token overflow
  if (conversationHistory.length > 20) {
    conversationHistory.splice(0, conversationHistory.length - 20);
  }

  try {
    const response = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 300,
      system: SYSTEM_PROMPT,
      messages: conversationHistory,
    });

    const reply = response.content[0].text;
    conversationHistory.push({ role: "assistant", content: reply });

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ reply }));
  } catch (error) {
    console.error("Claude API error:", error.message);
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: "AI 응답 생성에 실패했어요." }));
  }
}

async function serveStatic(req, res) {
  const filePath = req.url === "/" ? "/index.html" : req.url;
  const fullPath = join(process.cwd(), filePath);
  const ext = extname(fullPath);

  try {
    const data = await readFile(fullPath);
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "text/plain" });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end("Not Found");
  }
}

const server = createServer((req, res) => {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === "POST" && req.url === "/api/chat") {
    return handleChat(req, res);
  }

  serveStatic(req, res);
});

server.listen(PORT, () => {
  console.log(`✨ 비서야 서버가 http://localhost:${PORT} 에서 실행 중입니다!`);
});
