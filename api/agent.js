// الخادم الصغير: يتحدث مع الذكاء الاصطناعي. المفتاح السري يبقى هنا فقط.
const MODEL = process.env.AI_MODEL || "claude-haiku-5-5";

const SYSTEM = `You are the warm-message agent of an app called Nabdh.
The user writes a short personal message. Do three things:
1. Detect its mood: one of happy, calm, excited, sad, angry.
2. Decide if it sounds dry or cold.
3. Suggest a warmer version in the SAME language and dialect, same meaning, short, natural.
Rules: never add new facts, never exaggerate. If the message is already warm, return it unchanged.
If the text is unclear or not a personal message, set confidence below 0.5 and suggestion to "".
Return ONLY JSON: {"mood":"...","dry":true,"confidence":0.0,"suggestion":"...","reason":"one short sentence"}`;

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const text = String((req.body && req.body.text) || "").trim().slice(0, 500);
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
        max_tokens: 300,
        system: SYSTEM,
        messages: [{ role: "user", content: text }],
      }),
    });
    if (!r.ok) return res.status(502).json({ error: "ai failed" });
    const data = await r.json();
    const raw = (data.content || []).map((b) => b.text || "").join("");
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
    const moods = ["happy", "calm", "excited", "sad", "angry"];
    return res.status(200).json({
      mood: moods.includes(parsed.mood) ? parsed.mood : "calm",
      dry: !!parsed.dry,
      confidence: Number(parsed.confidence) || 0,
      suggestion: String(parsed.suggestion || "").slice(0, 500),
      reason: String(parsed.reason || "").slice(0, 200),
    });
  } catch (e) {
    return res.status(500).json({ error: "agent error" });
  }
}
