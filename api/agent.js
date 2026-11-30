// الخادم الصغير لنبض: يتحدث مع نموذج الذكاء الاصطناعي.
// المفاتيح السرية تبقى هنا فقط (في إعدادات Vercel)، ولا تُكتب في أي ملف.
// يعمل بمفتاح Gemini المجاني (GEMINI_API_KEY) أو بمفتاح Claude (ANTHROPIC_API_KEY).
// إن وُجد الاثنان يُستخدم Gemini أولاً.
// نموذج خفيف (Flash-Lite) أوسع حصة مجانية. إن كان مشغولاً (503) أو تجاوزنا الحصة (429)
// ننتقل تلقائياً إلى النموذج التالي في القائمة.
const GEMINI_MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.7-flash",
].filter((m, i, arr) => m && arr.indexOf(m) === i);
const CLAUDE_MODEL = process.env.AI_MODEL || "claude-haiku-5-5";

const MOOD_SYSTEM = `You read short personal messages, often in Arabic dialects (Iraqi, Gulf, Levantine, Egyptian), Kurdish (Sorani and Badini/Kurmanji, written in Arabic or Latin script), English, or mixes of these.
Infer the emotion the writer is expressing from the MEANING, the situation, the tone and emojis. Do NOT rely on emotion keywords being present.
Choose exactly one mood: happy, calm, excited, sad, angry.
Examples: "ما أحد سأل عني اليوم" -> sad. "كل مرة نفس الشي وما أحد يسمع" -> angry. "خلصت المشروع والكل صفّق لي" -> excited. "کەس پرسیاری لێنەکردم ئەمڕۆ" -> sad.
If the text is too short or unclear, return calm with low confidence.
Return ONLY JSON: {"mood":"...","confidence":0.0}`;

const SUGGEST_SYSTEM = `You are the warm-message agent of an app called Nabdh.
The user is WRITING a message that they will send to someone. You never reply to the user; you only rewrite THEIR message.
Do three things:
1. Detect its mood from its meaning (not keywords): happy, calm, excited, sad, angry.
2. Decide if it sounds dry or cold.
3. Rewrite the SAME message, in the writer's own voice (first person, same sender, same receiver), a bit warmer, short and natural, in the SAME language, dialect and script (Arabic, Kurdish in the same script the user used, or English).
Rules: keep the same meaning and the same facts. Never add new facts, never answer the message, never speak as the receiver, never change who is speaking. Do not exaggerate. If the message is already warm, return it unchanged.
Write "reason" in the SAME language as the user's message (an Arabic message gets an Arabic reason, a Kurdish message a Kurdish reason, an English message an English reason): one short, kind sentence, addressed to the writer.
If the text is unclear, set confidence below 0.5 and suggestion to "".
Examples:
"ما حد سأل عني اليوم" -> {"mood":"sad","dry":true,"confidence":0.9,"suggestion":"ما حد سأل عني اليوم، وأحتاج أحد يسأل عني","reason":"رسالتك تحمل شعوراً بالوحدة، فجعلتُها أصدق وأدفأ."}
"تعال بسرعة" -> {"mood":"calm","dry":true,"confidence":0.8,"suggestion":"تعال بسرعة لو سمحت، أحتاجك","reason":"كانت الرسالة قصيرة وجافة، فأضفتُ لطفاً بسيطاً."}
Return ONLY JSON: {"mood":"...","dry":true,"confidence":0.0,"suggestion":"...","reason":"..."}`;

const MOODS = ["happy", "calm", "excited", "sad", "angry"];

async function askGemini(system, text, maxTokens) {
  for (const model of GEMINI_MODELS) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-goog-api-key": process.env.GEMINI_API_KEY,
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: "user", parts: [{ text }] }],
            generationConfig: {
              // نترك مجالاً للتفكير الداخلي حتى لا يُقطع الجواب
              maxOutputTokens: Math.max(maxTokens, 1024),
              temperature: 0.4,
              responseMimeType: "application/json",
            },
          }),
        }
      );
      if (!r.ok) {
        console.error("Gemini error", model, r.status, (await r.text()).slice(0, 300));
        continue; // جرّب النموذج التالي
      }
      const data = await r.json();
      const parts =
        (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
      const out = parts.map((p) => p.text || "").join("");
      if (out) return out;
    } catch (e) {
      console.error("Gemini fetch failed", model, e);
    }
  }
  return null;
}

async function askClaude(system, text, maxTokens) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: CLAUDE_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: "user", content: text }],
    }),
  });
  if (!r.ok) {
    console.error("Claude error", r.status, await r.text());
    return null;
  }
  const data = await r.json();
  return (data.content || []).map((b) => b.text || "").join("");
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const body = req.body || {};
  const text = String(body.text || "").trim().slice(0, 500);
  const suggest = body.mode === "suggest";
  if (!text) return res.status(400).json({ error: "empty" });

  const useGemini = !!process.env.GEMINI_API_KEY;
  if (!useGemini && !process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "no key" });

  try {
    const system = suggest ? SUGGEST_SYSTEM : MOOD_SYSTEM;
    const maxTokens = suggest ? 300 : 60;
    const raw = useGemini ? await askGemini(system, text, maxTokens) : await askClaude(system, text, maxTokens);
    if (raw === null) return res.status(502).json({ error: "ai failed" });

    const p = JSON.parse(raw.replace(/```json|```/g, "").trim());
    const mood = MOODS.includes(p.mood) ? p.mood : "calm";
    const confidence = Number(p.confidence) || 0;
    if (!suggest) return res.status(200).json({ mood, confidence });
    return res.status(200).json({
      mood,
      confidence,
      dry: !!p.dry,
      suggestion: String(p.suggestion || "").slice(0, 500),
      reason: String(p.reason || "").slice(0, 200),
    });
  } catch (e) {
    console.error("agent error", e);
    return res.status(500).json({ error: "agent error" });
  }
}
