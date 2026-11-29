// الخادم الصغير لنبض: يتحدث مع نموذج الذكاء الاصطناعي.
// المفتاح السري يبقى هنا فقط (في إعدادات Vercel)، ولا يُكتب في أي ملف.
const MODEL = process.env.AI_MODEL || "claude-haiku-5-5";

const MOOD_SYSTEM = `You read short personal messages, often in Arabic dialects (Iraqi, Gulf, Levantine, Egyptian), Kurdish (Sorani and Badini/Kurmanji, written in Arabic or Latin script), English, or mixes of these.
Infer the emotion the writer is expressing from the MEANING, the situation, the tone and emojis. Do NOT rely on emotion keywords being present.
Choose exactly one mood: happy, calm, excited, sad, angry.
Examples: "ما أحد سأل عني اليوم" -> sad. "كل مرة نفس الشي وما أحد يسمع" -> angry. "خلصت المشروع والكل صفّق لي" -> excited. "کەس پرسیاری لێنەکردم ئەمڕۆ" -> sad.
If the text is too short or unclear, return calm with low confidence.
Return ONLY JSON: {"mood":"...","confidence":0.0}`;

const SUGGEST_SYSTEM = `You are the warm-message agent of an app called Nabdh.
The user writes a short personal message. Do three things:
1. Detect its mood from its meaning (not keywords): happy, calm, excited, sad, angry.
2. Decide if it sounds dry or cold.
3. Suggest a warmer version in the SAME language and dialect (Arabic, Kurdish in the same script the user used, or English), same meaning, short and natural.
Rules: never add new facts, never exaggerate. If the message is already warm, return it unchanged.
If the text is unclear, set confidence below 0.5 and suggestion to "".
Return ONLY JSON: {"mood":"...","dry":true,"confidence":0.0,"suggestion":"...","reason":"one short sentence"}`;

const MOODS = ["happy", "calm", "excited", "sad", "angry"];

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const body = req.body || {};
  const text = String(body.text || "").trim().slice(0, 500);
  const suggest = body.mode === "suggest";
  if (!text) return res.status(400).json({ error: "empty" });
  if (!process.env.ANTHROPIC_API_KEY) return res.status(500).json({ error: "no key" });

  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: MODEL,
        max_tokens: suggest ? 300 : 60,
        system: suggest ? SUGGEST_SYSTEM : MOOD_SYSTEM,
        messages: [{ role: "user", content: text }],
      }),
    });
    if (!r.ok) {
      console.error("AI error", r.status, await r.text());
      return res.status(502).json({ error: "ai failed", status: r.status });
    }
    const data = await r.json();
    const raw = (data.content || []).map((b) => b.text || "").join("");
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
