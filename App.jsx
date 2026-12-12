import React, { useState, useEffect, useRef } from "react";
import { MessageCircle, Mic, Bell, Send, Play, Pause, Sparkles, Volume2, Share2 } from "lucide-react";

/*
  Design tokens — Nabdh (نبض / "Pulse")
  Palette:
    parchment   #F6EEDA  — base background, warm hand-inked paper
    ink         #3E3A34  — primary text, soft charcoal not pure black
    skyMist     #7EC8DE  — primary accent, spirited-away sky
    leaf        #7C9B6C  — secondary accent, forest green
    ember       #E8935C  — warm accent, sunset / urgency
    lavender    #B9A6D1  — soft highlight, dusk glow
  Type:
    Display: "Baloo 2" (rounded, hand-drawn warmth)
    Body:    "Nunito" (friendly, legible)
  Signature element: the Awly robot mascot — a full-body figure with an
  antenna, soft ear pieces, and a dark screen face whose cyan eyes and
  mouth animate in sync with speech. Its expression is never chosen by
  hand: Nabdh reads each message's text and sets the mood automatically
  (see detectMood / MOOD_STYLES below).
*/

const FONT_IMPORT_URL =
  "https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700&family=Nunito:wght@400;600;700;800&display=swap";

const TOKENS = {
  parchment: "#F6EEDA",
  parchmentDeep: "#EFE3C7",
  ink: "#3E3A34",
  inkSoft: "#6B6458",
  sky: "#7EC8DE",
  skyDeep: "#4FA8C4",
  leaf: "#7C9B6C",
  leafDeep: "#5F8250",
  ember: "#E8935C",
  emberDeep: "#D2703A",
  lavender: "#B9A6D1",
  card: "#FFFDF7",
};

/*
  Automatic mood engine.
  The person never picks an emotion by hand — Nabdh reads the text of
  each message and derives the character's mood from it.

  Two layers:
    1) AI agent (/api/agent) — reads the MEANING of the message, so it works
       without any emotion keyword ("ما أحد سأل عني اليوم" -> sad).
    2) detectMood below — a lightweight keyword/punctuation fallback that is
       used while the AI is thinking, or if the AI is unreachable.
*/
const MOOD_STYLES = {
  happy: { hue: TOKENS.leaf, eyeDy: -7.5, mouthDy: 6, lift: 1.5, labelAr: "سعيد", emoji: "🙂" },
  calm: { hue: TOKENS.sky, eyeDy: -5, mouthDy: 4, lift: 0, labelAr: "هادئ", emoji: "😌" },
  excited: { hue: TOKENS.ember, eyeDy: -9, mouthDy: 7, lift: 3, labelAr: "متحمس", emoji: "🤩" },
  sad: { hue: TOKENS.lavender, eyeDy: 5, mouthDy: -5, lift: -1.5, labelAr: "حزين", emoji: "😔" },
  angry: { hue: TOKENS.emberDeep, eyeDy: 2, mouthDy: -6, lift: -2.5, labelAr: "غاضب", emoji: "😠" },
};

const SAD_HINTS = ["حزين", "زعلان", "تعبان", "تعبت", "متضايق", "وحيد", "أسفة", "آسف", "😢", "💔", "😞", "sad", "lonely", "tired", "upset", "depressed", "unhappy", "خەمبار", "خەمگین", "غەمگین", "دڵتەنگ", "دلتەنگ", "تەنیام", "ماندووم", "xemgîn", "xemgin", "xemgînim", "dilteng", "dilteng im"];
const ANGRY_HINTS = ["غاضب", "عصبي", "مستفز", "زعلت مني", "طفشان", "مو راضي", "😠", "😡", "🤬", "angry", "furious", "annoyed", "irritated", "hate", "توڕە", "تووڕە", "توڕەم", "عەسەبی", "بێزارم", "hêrs", "hers", "tûre", "ture", "aciz"];
const EXCITED_HINTS = ["!", "يجنن", "رهيب", "حماس", "🔥", "😍", "واو", "ماشاء الله", "excited", "amazing", "awesome", "wow", "زۆر خۆشە", "سەرسام", "جوانە", "heyecan", "pir xweş e", "pir xwes e"];
const HAPPY_HINTS = ["حلو", "سعيد", "فرحان", "😊", "🌾", "الحمدلله", "يعطيك العافية", "happy", "glad", "great", "thank", "خۆشحاڵ", "دڵخۆش", "شادم", "باشم", "kêfxweş", "kefxwes", "dilxweş", "dilxwes", "şad im", "sad im"];

/*
  توحيد الكتابة: كثيرون يكتبون الكوردية بلوحة مفاتيح عربية (ه بدل ە، ر بدل ڕ، ي بدل ێ ...)
  والكوردية اللاتينية بلا علامات (ê î û ş ç). لذلك نوحّد النص والكلمات قبل المقارنة.
*/
function norm(s) {
  return (s || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىيیێ]/g, "ي")
    .replace(/[كک]/g, "ك")
    .replace(/[ەھةه]/g, "ه")
    .replace(/[ڕر]/g, "ر")
    .replace(/[ڵل]/g, "ل")
    .replace(/[ۆو]/g, "و")
    .replace(/ڤ/g, "ف")
    .replace(/[êé]/g, "e")
    .replace(/[îí]/g, "i")
    .replace(/[ûú]/g, "u")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c");
}

const HINT_LISTS = {
  angry: ANGRY_HINTS.concat(["tore", "tora", "ture", "tura", "tûre", "toreme", "torame"]).map(norm),
  sad: SAD_HINTS.map(norm),
  excited: EXCITED_HINTS.map(norm),
  happy: HAPPY_HINTS.map(norm),
};

// كلمة لاتينية بسيطة تُقارن ببداية كل كلمة، وغيرها (عربي/كوردي/رموز) يُبحث عنه داخل النص
function hasHint(list, t, tokens) {
  return list.some((w) => (/^[a-z]+$/.test(w) ? tokens.some((k) => k.startsWith(w)) : t.includes(w)));
}

function detectMood(text) {
  const t = norm(text).trim();
  if (!t) return "calm";
  const tokens = t.split(/[^a-z]+/).filter(Boolean);
  if (hasHint(HINT_LISTS.angry, t, tokens)) return "angry";
  if (hasHint(HINT_LISTS.sad, t, tokens)) return "sad";
  if (hasHint(HINT_LISTS.excited, t, tokens)) return "excited";
  if (hasHint(HINT_LISTS.happy, t, tokens)) return "happy";
  return "calm";
}

/*
  لغة الواجهة تتغير تلقائياً حسب ما تكتبه المستخدمة، بلا أي زر:
  حروف كوردية خاصة (ە ڕ ڵ ۆ ێ ڤ) أو لاتينية كوردية (ê î û ş ç) -> كوردي،
  حروف لاتينية عادية -> إنجليزي، وغير ذلك بالحروف العربية -> عربي.
*/
const STRINGS = {
  ar: {
    title: "رسالة جديدة",
    caption: "هكذا ستتكلم شخصيتك",
    speaking: "تُقرأ رسالتك…",
    sent: "تم الإرسال ✓",
    placeholder: "اكتب رسالتك...",
    aiBtn: "اقترح صياغة أدفأ (ذكاء اصطناعي)",
    useIt: "استخدم الاقتراح",
    keep: "أبقِ رسالتي",
    error: "الوكيل مشغول الآن، نستخدم الكشف البسيط مؤقتاً. جرّبي بعد لحظات",
    unsure: "لست متأكداً من فهم الرسالة، عدّليها أو أرسليها كما هي",
    privacy: "لقراءة المزاج بالذكاء الاصطناعي تُرسل رسالتك إلى خدمة خارجية، ولا يحفظها نبض",
    share: "مشاركة الرسالة",
    fromNabd: "من نبض 💛",
    copied: "تم نسخ الرسالة ✓",
    saved: "تم حفظ الرسالة الصوتية ✓",
    listening: "جارٍ الاستماع… تكلّمي الآن",
    voiceMsg: "رسالة صوتية",
    micTitle: "سجّل رسالة بصوتك",
    micError: "تعذّر استخدام الميكروفون، اسمحي للمتصفح بالوصول إليه",
    play: "تشغيل",
    del: "حذف",
    noVoice: "لا يوجد صوت للقراءة الآن على هذا المتصفح. جرّبي Chrome أو المسي الشاشة وحاولي مرة أخرى",
  },
  ku: {
    title: "نامەی نوێ",
    caption: "ئەمە شێوازی قسەکردنی کارەکتەرەکەتە",
    speaking: "نامەکەت دەخوێنرێتەوە…",
    sent: "نێردرا ✓",
    placeholder: "نامەکەت بنووسە...",
    aiBtn: "پێشنیاری نووسینێکی گەرمتر (ژیریی دەستکرد)",
    useIt: "ئەم پێشنیارە بەکاربهێنە",
    keep: "نامەکەی خۆم بهێڵەوە",
    error: "ئەیجێنتەکە ئێستا سەرقاڵە، بۆ ماوەیەک دۆزینەوەی سادە بەکاردێت. دوای ساتێک هەوڵ بدەوە",
    unsure: "دڵنیا نیم لە تێگەیشتن لە نامەکە، دەستکاری بکە یان وەک خۆی بینێرە",
    privacy: "بۆ خوێندنەوەی هەست بە ژیریی دەستکرد، نامەکەت بۆ خزمەتگوزارییەکی دەرەکی دەنێردرێت و نبض هەڵیناگرێت",
    share: "هاوبەشکردنی نامە",
    fromNabd: "لە نبضەوە 💛",
    copied: "نامەکە کۆپی کرا ✓",
    saved: "نامە دەنگییەکە پاشەکەوت کرا ✓",
    listening: "گوێ دەگرم… ئێستا قسە بکە",
    voiceMsg: "نامەی دەنگی",
    micTitle: "نامەیەک بە دەنگی خۆت تۆمار بکە",
    micError: "نەتوانرا مایکرۆفۆن بەکاربهێنرێت، ڕێگە بە وێبگەڕ بدە",
    play: "لێدان",
    del: "سڕینەوە",
    noVoice: "ئێستا دەنگی خوێندنەوە لەم وێبگەڕەدا بەردەست نییە. Chrome تاقی بکەرەوە یان شاشەکە دەست لێبدە و دووبارە هەوڵ بدەوە",
  },
  en: {
    title: "New message",
    caption: "This is how your character will speak",
    speaking: "Speaking your message…",
    sent: "Sent ✓",
    placeholder: "Write your message...",
    aiBtn: "Suggest a warmer wording (AI)",
    useIt: "Use suggestion",
    keep: "Keep mine",
    error: "The agent is busy, using simple detection for now. Try again in a moment",
    unsure: "I am not sure I understood the message, edit it or send it as it is",
    privacy: "To read the mood with AI, your message is sent to an external service and Nabdh does not store it",
    share: "Share message",
    fromNabd: "Sent from Nabdh 💛",
    copied: "Message copied ✓",
    saved: "Voice message saved ✓",
    listening: "Listening… speak now",
    voiceMsg: "Voice message",
    micTitle: "Record a voice message",
    micError: "Could not use the microphone, please allow access",
    play: "Play",
    del: "Delete",
    noVoice: "No voice is available in this browser right now. Try Chrome, or tap the screen and try again",
  },
};

// كلمات كوردية شائعة (بعد التوحيد) تكفي لاكتشاف الكوردية حتى لو كُتبت بلوحة مفاتيح عربية
const KU_WORDS = ["ئهز", "ئهمن", "ئهمه", "ئهوه", "ههمو", "ههر", "دهكهم", "ناكهم", "نهبم", "ez", "xwes", "xemgin", "xemginim", "torame", "torama", "tore", "spas", "cawa"];

function detectLang(text) {
  const raw = text || "";
  if (/[ەڕڵۆێڤ]/.test(raw)) return "ku";
  const tokens = norm(raw).split(/[^a-z\u0600-\u06FF]+/).filter(Boolean);
  if (tokens.some((k) => KU_WORDS.includes(k))) return "ku";
  const latin = (raw.match(/[A-Za-zêîûşçÊÎÛŞÇ]/g) || []).length;
  const arabic = (raw.match(/[\u0600-\u06FF]/g) || []).length;
  if (!latin && !arabic) return null;
  if (latin > arabic) return /[êîûşçÊÎÛŞÇ]/.test(raw) ? "ku" : "en";
  return "ar";
}

/*
  ===== إصلاحات الجوال =====
  useIsMobile: يكشف الجوال.
     (استُخدم هنا فقط لتكبير خط خانة الكتابة على الجوال حتى لا يكبّر آيفون الصفحة.)
*/
function useIsMobile() {
  const get = () => typeof window !== "undefined" && window.innerWidth <= 520;
  const [mobile, setMobile] = useState(get);
  useEffect(() => {
    const on = () => setMobile(get());
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return mobile;
}

/*
  ===== إصلاح الصوت =====
  اختيار الصوت حسب لغة الرسالة نفسها: إنجليزي -> صوت إنجليزي، عربي -> صوت عربي،
  كوردي -> صوت كوردي إن وُجد وإلا العربي. (سابقاً كان يُستخدم الصوت العربي لكل شيء
  فتُقرأ الإنجليزية بصوت عربي وتصير غير مفهومة.)
*/
function pickVoice(langCode) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  const wanted = langCode === "en" ? ["en"] : langCode === "ku" ? ["ckb", "ku", "ar"] : ["ar"];
  for (const p of wanted) {
    const v = voices.find((x) => x.lang && x.lang.toLowerCase().replace("_", "-").startsWith(p));
    if (v) return v;
  }
  return null;
}

/*
  ===== نطق مشترك بين Chat وCompose (جديد) =====
  - ننتظر قليلاً بعد cancel() قبل speak(): كروم على أندرويد يُسقط الكلام أحياناً إذا جاء مباشرة بعده.
  - ننتظر تحميل قائمة الأصوات (تكون فارغة في أول ثوانٍ بعد فتح الصفحة، كما عند مسح QR).
  - إذا لم يبدأ الصوت خلال ثانيتين أو حدث خطأ، نعيد المحاولة مرة واحدة، ثم نبلّغ onFail.
  - الرموز التعبيرية تُحذف من النص المنطوق حتى لا تُقرأ بأسمائها.
  يعيد false فقط إذا كان المتصفح لا يدعم النطق أصلاً.
*/
let speakSeq = 0;

function stopSpeaking() {
  speakSeq++;
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
}

function speakText(message, handlers) {
  const h = handlers || {};
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const clean = (message || "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, "")
    .trim();
  if (!clean) {
    if (h.onEnd) h.onEnd();
    return true;
  }
  const synth = window.speechSynthesis;
  const mySeq = ++speakSeq;

  const attempt = (n) => {
    if (mySeq !== speakSeq) return;
    try { synth.cancel(); } catch (e) {}
    setTimeout(() => {
      if (mySeq !== speakSeq) return;

      const go = () => {
        if (mySeq !== speakSeq) return;
        const u = new SpeechSynthesisUtterance(clean);
        const code = detectLang(clean) || "ar";
        const chosen = pickVoice(code);
        if (chosen) {
          u.voice = chosen;
          u.lang = chosen.lang;
        } else {
          u.lang = code === "en" ? "en-US" : "ar-SA";
        }
        u.rate = 1;
        u.volume = 1;

        let started = false;
        let retried = false;
        const retry = () => {
          if (started || retried || mySeq !== speakSeq) return;
          retried = true;
          if (n < 1) attempt(n + 1);
          else if (h.onFail) h.onFail();
        };

        u.onstart = () => {
          started = true;
          if (mySeq === speakSeq && h.onStart) h.onStart();
        };
        u.onend = () => {
          if (mySeq === speakSeq && h.onEnd) h.onEnd();
        };
        u.onerror = (e) => {
          // interrupted/canceled تعني أننا نحن أوقفناه عمداً
          if (e && (e.error === "interrupted" || e.error === "canceled")) return;
          console.error("Speech error:", e);
          retry();
        };

        try { synth.resume(); } catch (e) {}
        synth.speak(u);
        setTimeout(retry, 2000);
      };

      if ((synth.getVoices() || []).length === 0) {
        let ran = false;
        const run = () => {
          if (ran) return;
          ran = true;
          synth.onvoiceschanged = null;
          go();
        };
        synth.onvoiceschanged = run;
        setTimeout(run, 800);
      } else {
        go();
      }
    }, 120);
  };

  attempt(0);
  return true;
}

function useLipSync(active) {
  const [mouth, setMouth] = useState(0.3);
  useEffect(() => {
    if (!active) {
      setMouth(0.2);
      return;
    }
    let raf;
    let t = 0;
    const tick = () => {
      t += 0.18;
      const wobble = Math.abs(Math.sin(t * 2.3)) * 0.7 + Math.abs(Math.sin(t * 5.1)) * 0.3;
      setMouth(0.25 + wobble * 0.75);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return mouth;
}

function SpiritFace({ mood = "calm", speaking = false, size = 64, hue }) {
  const mouthOpen = useLipSync(speaking);
  const style = MOOD_STYLES[mood] || MOOD_STYLES.calm;
  const resolvedHue = hue || style.hue;
  const eyeLift = style.lift;
  const idleCurve = Math.max(0, 1 - mouthOpen * 1.6);
  const height = size * 1.55;

  return (
    <div
      style={{
        width: size,
        height,
        position: "relative",
        filter: speaking ? `drop-shadow(0 0 14px ${resolvedHue}88)` : "none",
        transition: "filter 0.3s ease",
        animation: speaking ? "bodyBob 0.55s ease-in-out infinite" : "none",
      }}
    >
      {/* aura */}
      <div
        style={{
          position: "absolute",
          inset: "6% 0%",
          borderRadius: "40%",
          background: `radial-gradient(ellipse at 50% 30%, ${resolvedHue}50, transparent 70%)`,
          animation: speaking ? "auraPulse 1.1s ease-in-out infinite" : "none",
        }}
      />
      {/* Awly — full-body robot, no circular frame */}
      <svg viewBox="0 0 100 155" width={size} height={height} style={{ position: "relative" }}>
        <defs>
          <linearGradient id={`body-${resolvedHue}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FBC56B" />
            <stop offset="100%" stopColor="#F5A83C" />
          </linearGradient>
        </defs>

        {/* arms — fold inward across the chest when angry, otherwise relaxed at the sides */}
        <g
          stroke="none"
          style={{
            transformBox: "fill-box",
            transformOrigin: "50% 50%",
          }}
        >
          <rect
            x="13"
            y="76"
            width="13"
            height="40"
            rx="6.5"
            fill={`url(#body-${resolvedHue})`}
            transform={mood === "angry" ? "rotate(50 19.5 96)" : "rotate(-7 19.5 96)"}
            style={{ transition: "transform 0.35s ease" }}
          />
          <circle cx={mood === "angry" ? 46 : 18} cy={mood === "angry" ? 88 : 115} r="8.5" fill="#2A2A2E" style={{ transition: "cx 0.35s ease, cy 0.35s ease" }} />
          <rect
            x="74"
            y="76"
            width="13"
            height="40"
            rx="6.5"
            fill={`url(#body-${resolvedHue})`}
            transform={mood === "angry" ? "rotate(-50 80.5 96)" : "rotate(7 80.5 96)"}
            style={{ transition: "transform 0.35s ease" }}
          />
          <circle cx={mood === "angry" ? 54 : 82} cy={mood === "angry" ? 88 : 115} r="8.5" fill="#2A2A2E" style={{ transition: "cx 0.35s ease, cy 0.35s ease" }} />
        </g>

        {/* legs — right leg stomps repeatedly while angry */}
        <rect x="30" y="118" width="16" height="30" rx="6" fill={`url(#body-${resolvedHue})`} />
        <g style={{ animation: mood === "angry" ? "stompLeg 0.5s ease-in-out infinite" : "none", transformBox: "fill-box", transformOrigin: "50% 0%" }}>
          <rect x="54" y="118" width="16" height="30" rx="6" fill={`url(#body-${resolvedHue})`} />
          <rect x="52" y="132" width="20" height="8" rx="4" fill="#2A2A2E" />
          <ellipse cx="62" cy="150" rx="11" ry="6" fill="#E8935C" />
        </g>
        <rect x="28" y="132" width="20" height="8" rx="4" fill="#2A2A2E" />
        <ellipse cx="38" cy="150" rx="11" ry="6" fill="#E8935C" />

        {/* torso */}
        <rect x="24" y="70" width="52" height="52" rx="22" fill={`url(#body-${resolvedHue})`} stroke="#C97F2A" strokeOpacity="0.2" strokeWidth="1.2" />
        <path d="M36 92 h10 l4 6 h8" stroke="#C97F2A" strokeOpacity="0.4" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />

        {/* head group — tilts and sways when sad, nods gently when happy */}
        <g
          style={{
            transformBox: "fill-box",
            transformOrigin: "50% 100%",
            animation:
              mood === "sad"
                ? "headTiltSway 1.8s ease-in-out infinite"
                : mood === "happy"
                ? "headNod 0.9s ease-in-out infinite"
                : "none",
            transition: "transform 0.3s ease",
          }}
        >
        {/* antenna — droops slightly for a sad mood */}
        <line
          x1="50"
          y1="18"
          x2={mood === "sad" ? 46 : 50}
          y2={mood === "sad" ? 9 : 6}
          stroke={TOKENS.ink}
          strokeOpacity="0.35"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <circle cx={mood === "sad" ? 46 : 50} cy={mood === "sad" ? 9 : 6} r="4" fill={resolvedHue} />

        {/* ears */}
        <rect x="8" y="38" width="12" height="24" rx="6" fill="#C7D3D6" stroke={TOKENS.ink} strokeOpacity="0.12" />
        <rect x="80" y="38" width="12" height="24" rx="6" fill="#C7D3D6" stroke={TOKENS.ink} strokeOpacity="0.12" />
        <circle cx="14" cy="50" r="2.8" fill="#8FA3A8" />
        <circle cx="86" cy="50" r="2.8" fill="#8FA3A8" />

        {/* head */}
        <rect x="17" y="17" width="66" height="60" rx="24" fill={`url(#body-${resolvedHue})`} stroke="#C97F2A" strokeOpacity="0.25" strokeWidth="1.4" />

        {/* screen */}
        <rect x="27" y="30" width="46" height="36" rx="14" fill="#181A1F" />

        {/* eyes: curve direction/height set by the detected mood */}
        <path
          d={`M34 ${46 - eyeLift} q6.5 ${style.eyeDy} 13 0`}
          stroke={resolvedHue}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d={`M53 ${46 - eyeLift} q6.5 ${style.eyeDy} 13 0`}
          stroke={resolvedHue}
          strokeWidth="3.6"
          strokeLinecap="round"
          fill="none"
        />

        {/* idle mouth curve (smile or frown per mood), fades as it opens to speak */}
        <path
          d={`M41 59 q9 ${style.mouthDy} 18 0`}
          stroke="#EAF9FB"
          strokeWidth="2.8"
          strokeLinecap="round"
          fill="none"
          opacity={idleCurve}
        />

        {/* open mouth for lip-sync while speaking */}
        <ellipse
          cx="50"
          cy="59"
          rx={mood === "excited" ? 10 : 8}
          ry={mouthOpen * 8}
          fill="#0B0C10"
          opacity={speaking ? 1 : 0}
        />
        <rect
          x="43.5"
          y={59 - mouthOpen * 8}
          width="13"
          height={Math.max(0, mouthOpen * 3)}
          rx="1.8"
          fill="#EAF9FB"
          opacity={speaking ? 0.9 : 0}
        />
        </g>
      </svg>
    </div>
  );
}

function Waveform({ active }) {
  const bars = 14;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 2, height: 20 }}>
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          style={{
            width: 3,
            borderRadius: 2,
            background: TOKENS.skyDeep,
            height: active ? undefined : 4,
            animation: active ? `bar 0.9s ease-in-out ${i * 0.06}s infinite` : "none",
            opacity: active ? 1 : 0.35,
          }}
        />
      ))}
    </div>
  );
}

function PhoneChrome({ children, statusLabel }) {
  return (
    <div
      style={{
        width: 340,
        height: 660,
        borderRadius: 44,
        background: "#20201F",
        padding: 12,
        boxShadow: "0 30px 60px -20px rgba(62,58,52,0.45), 0 0 0 1px rgba(62,58,52,0.06)",
        position: "relative",
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: 34,
          overflow: "hidden",
          position: "relative",
          background: TOKENS.parchment,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <div
          style={{
            height: 30,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Nunito, sans-serif",
            fontSize: 11,
            fontWeight: 700,
            color: TOKENS.ink,
            letterSpacing: 0.5,
          }}
        >
          {statusLabel}
        </div>
        <div
          style={{
            position: "absolute",
            top: 6,
            left: "50%",
            transform: "translateX(-50%)",
            width: 90,
            height: 18,
            borderRadius: 12,
            background: "#20201F",
          }}
        />
        <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function TabBar({ active, setActive }) {
  const tabs = [
    { id: "chat", label: "Chat", icon: MessageCircle },
    { id: "compose", label: "Compose", icon: Mic },
    { id: "alerts", label: "Alerts", icon: Bell },
  ];
  return (
    <div
      style={{
        display: "flex",
        borderTop: `1px solid ${TOKENS.parchmentDeep}`,
        background: TOKENS.card,
        padding: "8px 10px 12px",
      }}
    >
      {tabs.map((t) => {
        const Icon = t.icon;
        const isActive = active === t.id;
        return (
          <button
            key={t.id}
            onClick={() => setActive(t.id)}
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 3,
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px 0",
            }}
          >
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: isActive ? TOKENS.sky : "transparent",
                transition: "background 0.25s ease",
              }}
            >
              <Icon size={17} color={isActive ? "#fff" : TOKENS.inkSoft} strokeWidth={2.4} />
            </div>
            <span
              style={{
                fontFamily: "Nunito, sans-serif",
                fontSize: 10,
                fontWeight: 700,
                color: isActive ? TOKENS.skyDeep : TOKENS.inkSoft,
              }}
            >
              {t.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const MESSAGES = [
  { id: 1, from: "them", name: "أولي", text: "وصلت البيت أخيراً 🌾 اليوم كان طويل بس حلو" },
  { id: 2, from: "me", text: "الحمدلله ع السلامة، خذي راحتك الليلة" },
  { id: 3, from: "them", name: "أولي", text: "شفتِ القمر الليلة؟! يجنن" },
  { id: 4, from: "them", name: "أولي", text: "بصراحة اليوم كان صعب شوي، تعبت نفسياً" },
];

// ذاكرة مؤقتة لنتائج قراءة المزاج حتى لا نكرّر الطلب نفسه ونستهلك الحصة المجانية
const AI_MOOD_CACHE = {};

function ChatScreen() {
  // لا شخصية "تتكلم" عند الفتح: الصوت يبدأ فقط عندما تلمس المستخدمة الشخصية
  const [playingId, setPlayingId] = useState(null);
  const [noVoice, setNoVoice] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      clearTimeout(timerRef.current);
      stopSpeaking();
    };
  }, []);

  const stopChar = (id) => setPlayingId((cur) => (cur === id ? null : cur));

  // لمس الشخصية: ينطق الرسالة فعلاً (سابقاً كان يحرّك الفم فقط بلا صوت)
  const handleTap = (m) => {
    clearTimeout(timerRef.current);
    if (playingId === m.id) {
      stopSpeaking();
      setPlayingId(null);
      return;
    }
    stopSpeaking();
    setNoVoice(false);
    setPlayingId(m.id);
    const est = Math.min(9000, Math.max(2200, m.text.length * 110));
    timerRef.current = setTimeout(() => stopChar(m.id), est);
    const ok = speakText(m.text, {
      onStart: () => {
        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => stopChar(m.id), 20000);
      },
      onEnd: () => {
        clearTimeout(timerRef.current);
        stopChar(m.id);
      },
      onFail: () => setNoVoice(true),
    });
    if (!ok) setNoVoice(true);
  };

  // مزاج كل رسالة واردة: الكلمات الواضحة تكفي، ولا نستهلك حصة الوكيل إلا إذا لم نجد كلمة مزاج
  const [moods, setMoods] = useState({});
  useEffect(() => {
    MESSAGES.filter((m) => m.from === "them").forEach(async (m) => {
      if (detectMood(m.text) !== "calm") return;
      if (AI_MOOD_CACHE[m.text]) {
        setMoods((prev) => ({ ...prev, [m.id]: AI_MOOD_CACHE[m.text] }));
        return;
      }
      try {
        const r = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: m.text, mode: "mood" }),
        });
        if (!r.ok) return;
        const d = await r.json();
        AI_MOOD_CACHE[m.text] = d.mood;
        setMoods((prev) => ({ ...prev, [m.id]: d.mood }));
      } catch (e) {
        // إذا تعذّر الاتصال نبقى على الكشف البسيط
      }
    });
  }, []);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div
        style={{
          padding: "10px 16px 12px",
          borderBottom: `1px solid ${TOKENS.parchmentDeep}`,
          display: "flex",
          alignItems: "center",
          gap: 10,
          background: TOKENS.card,
        }}
      >
        <SpiritFace size={38} mood="calm" speaking={false} />
        <div>
          <div style={{ fontFamily: "Baloo 2, sans-serif", fontWeight: 700, fontSize: 15, color: TOKENS.ink }}>
            أولي
          </div>
          <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 11, color: TOKENS.leafDeep }}>
            ● متصلة الآن
          </div>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "20px 16px", display: "flex", flexDirection: "column", gap: 30 }}>
        {MESSAGES.map((m) => {
          const isThem = m.from === "them";
          const isPlaying = playingId === m.id;
          const detected = isThem ? moods[m.id] || detectMood(m.text) : null;
          const style = detected ? MOOD_STYLES[detected] : null;

          if (!isThem) {
            // sent messages: plain text, no bubble, just quiet alignment
            return (
              <div key={m.id} style={{ display: "flex", justifyContent: "flex-end" }}>
                <div
                  style={{
                    maxWidth: 200,
                    fontFamily: "Nunito, sans-serif",
                    fontSize: 13,
                    lineHeight: 1.5,
                    color: TOKENS.leafDeep,
                    fontWeight: 700,
                    direction: "rtl",
                    textAlign: "right",
                    // explicitly bubble-free: no container behind the words
                    background: "transparent",
                    border: "none",
                    boxShadow: "none",
                    borderRadius: 0,
                    padding: 0,
                    margin: 0,
                  }}
                >
                  {m.text}
                </div>
              </div>
            );
          }

          // incoming messages: the character IS the message — large, centered, front and center.
          // Mood is never chosen by the sender; Nabdh reads the text and sets it automatically.
          return (
            <div
              key={m.id}
              onClick={() => handleTap(m)}
              style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 10,
                cursor: "pointer",
                padding: "6px 4px",
              }}
            >
              <div
                style={{
                  transform: isPlaying ? "scale(1.14)" : "scale(1)",
                  transition: "transform 0.35s cubic-bezier(.34,1.56,.64,1)",
                }}
              >
                <SpiritFace size={104} mood={detected} speaking={isPlaying} />
              </div>
              <div
                style={{
                  maxWidth: 240,
                  fontFamily: "Nunito, sans-serif",
                  fontSize: isPlaying ? 15 : 13.5,
                  lineHeight: 1.6,
                  fontWeight: 800,
                  color: isPlaying ? TOKENS.ink : TOKENS.inkSoft,
                  direction: "rtl",
                  textAlign: "center",
                  transition: "color 0.25s ease, font-size 0.25s ease",
                  // explicitly bubble-free: no container behind the words
                  background: "transparent",
                  border: "none",
                  boxShadow: "none",
                  borderRadius: 0,
                  padding: 0,
                  margin: 0,
                }}
              >
                {m.text}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {isPlaying ? <Pause size={12} color={TOKENS.skyDeep} /> : <Play size={12} color={TOKENS.inkSoft} />}
                <Waveform active={isPlaying} />
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 4,
                  fontFamily: "Nunito, sans-serif",
                  fontSize: 9.5,
                  fontWeight: 700,
                  color: style.hue,
                  opacity: 0.75,
                }}
              >
                <Sparkles size={9} /> تم رصد المزاج تلقائياً: {style.labelAr} {style.emoji}
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          padding: "8px 10px",
          display: "flex",
          alignItems: "center",
          gap: 3,
          fontFamily: "Nunito, sans-serif",
          fontSize: 10,
          color: noVoice ? TOKENS.emberDeep : TOKENS.inkSoft,
          justifyContent: "center",
          textAlign: "center",
          direction: noVoice ? "rtl" : "ltr",
        }}
      >
        <Sparkles size={11} />{" "}
        {noVoice ? STRINGS.ar.noVoice : "tap a character to hear it speak — no bubbles, just voice"}
      </div>
    </div>
  );
}

// أفضل صيغة تسجيل يدعمها المتصفح (آيفون: mp4، كروم: webm)
function pickMime() {
  if (typeof MediaRecorder === "undefined") return "";
  const c = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
  return c.find((m) => MediaRecorder.isTypeSupported(m)) || "";
}

function ComposeScreen() {
  const isMobile = useIsMobile();

  const [recording, setRecording] = useState(false);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const [noVoice, setNoVoice] = useState(false);

  // ---- وكيل نبض ----
  const [agent, setAgent] = useState(null); // اقتراح الصياغة الأدفأ (بعد الضغط على الزر)
  const [aiMood, setAiMood] = useState(null); // المزاج الذي يقرأه الذكاء الاصطناعي من المعنى
  const [loading, setLoading] = useState(false);
  const [agentError, setAgentError] = useState("");

  // لغة الواجهة تتبع لغة الكتابة تلقائياً
  const [lang, setLang] = useState("ar");
  useEffect(() => {
    const l = detectLang(text);
    if (l) setLang(l);
  }, [text]);
  const t = STRINGS[lang];
  const dir = lang === "en" ? "ltr" : "rtl";
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  // عند مغادرة هذا التبويب نوقف أي نطق جارٍ
  useEffect(() => {
    return () => stopSpeaking();
  }, []);

  // ---- الرسالة الصوتية: تسجيل صوتك + تحويل الكلام إلى نص ليفهم الروبوت المزاج ----
  const [listening, setListening] = useState(false);
  const [voice, setVoice] = useState(null); // { blob, url, type }
  const [playing, setPlaying] = useState(false);
  const [micError, setMicError] = useState(false);
  const mrRef = useRef(null);
  const chunksRef = useRef([]);
  const recogRef = useRef(null);
  const recogOnRef = useRef(false);
  const audioRef = useRef(null);
  const discardVoiceRef = useRef(false);

  const stopPlay = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlaying(false);
  };

  const clearVoice = () => {
    stopPlay();
    if (voice && voice.url) URL.revokeObjectURL(voice.url);
    setVoice(null);
  };

  const playVoice = (onDone) => {
    if (!voice) return;
    stopSpeaking();
    stopPlay();
    const a = new Audio(voice.url);
    audioRef.current = a;
    a.onplay = () => setPlaying(true);
    a.onended = () => {
      setPlaying(false);
      if (onDone) onDone();
    };
    a.onerror = () => setPlaying(false);
    a.play().catch(() => setPlaying(false));
  };

  const startRecognition = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang === "en" ? "en-US" : lang === "ku" ? "ckb-IQ" : "ar-IQ";
    // finalText: كل ما ثبّته المتصفح من كلامك عبر كل جلسات الاستماع
    // lastInterim: الكلام المؤقت الذي لم يُثبَّت بعد (كان يضيع عندما تنتهي الجلسة فتختفي الجملة)
    let finalText = "";
    let lastInterim = "";
    rec.onresult = (ev) => {
      if (!recogOnRef.current) return;
      let interim = "";
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript + " ";
        else interim += r[0].transcript;
      }
      lastInterim = interim;
      const combined = (finalText + interim).trim();
      // لا نمسح النص الظاهر بنتيجة فارغة
      if (combined) {
        setText(combined);
        setAgent(null);
      }
    };
    rec.onerror = (e) => {
      if (!e) return;
      // الكوردية غير مدعومة في بعض المتصفحات: نرجع إلى العربية العراقية
      if (e.error === "language-not-supported" && rec.lang !== "ar-IQ") {
        rec.lang = "ar-IQ";
        try { rec.start(); } catch (err) {}
      }
      // إذا مُنع الميكروفون أو الخدمة لا نعيد المحاولة بلا نهاية
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        recogOnRef.current = false;
      }
    };
    rec.onend = () => {
      // ما لم يُثبَّت من الكلام قبل انتهاء الجلسة نحفظه بدل أن يضيع
      if (lastInterim.trim()) {
        finalText += lastInterim.trim() + " ";
        lastInterim = "";
        setText(finalText.trim());
      }
      // كروم يوقف الاستماع عند الصمت، فنعيد تشغيله ما دام التسجيل مستمراً
      if (recogOnRef.current) {
        setTimeout(() => {
          if (recogOnRef.current) {
            try { rec.start(); } catch (err) {}
          }
        }, 200);
      }
    };
    recogOnRef.current = true;
    recogRef.current = rec;
    try { rec.start(); } catch (err) {}
  };

  const startVoice = async () => {
    setMicError(false);
    clearVoice();
    discardVoiceRef.current = false;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = pickMime();
      const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        if (discardVoiceRef.current) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        const type = mr.mimeType || mime || "audio/webm";
        const blob = new Blob(chunksRef.current, { type });
        setVoice({ blob, url: URL.createObjectURL(blob), type });
        stream.getTracks().forEach((tr) => tr.stop());
      };
      mr.start();
      mrRef.current = mr;
      setText("");
      setListening(true);
      startRecognition();
    } catch (e) {
      setMicError(true);
    }
  };

  const stopVoice = () => {
    recogOnRef.current = false;
    try { if (recogRef.current) recogRef.current.stop(); } catch (e) {}
    try { if (mrRef.current && mrRef.current.state !== "inactive") mrRef.current.stop(); } catch (e) {}
    setListening(false);
  };

  // مشاركة الرسالة خارج التطبيق (واتساب، تيليغرام...) مع توقيع «من نبض»
  const handleShare = async () => {
    // إن وُجد نص (ما كتبته أو ما حُوّل من صوتك) نشارك النص؛ وإلا نشارك التسجيل الصوتي نفسه
    if (voice && !text.trim()) {
      const ext = voice.type.includes("mp4") ? "m4a" : voice.type.includes("ogg") ? "ogg" : "webm";
      const file = new File([voice.blob], `nabd-voice.${ext}`, { type: voice.type.split(";")[0] });
      const caption = t.fromNabd;
      try {
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({ files: [file], text: caption });
          return;
        }
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
      const a = document.createElement("a");
      a.href = voice.url;
      a.download = file.name;
      a.click();
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
      return;
    }
    if (!text.trim()) return;
    const msg = `${text.trim()}\n\n— ${t.fromNabd}`;
    try {
      if (navigator.share) {
        await navigator.share({ text: msg, url: window.location.origin });
        return;
      }
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(`${msg}\n${window.location.origin}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
    }
  };

  // يقرأ المعنى تلقائياً بعد أن تتوقف الكتابة لحظة قصيرة
  useEffect(() => {
    const key = text.trim();
    if (key.length < 6 || detectMood(key) !== "calm") {
      // نص قصير أو فيه كلمة مزاج واضحة: لا حاجة لاستهلاك حصة الذكاء الاصطناعي
      setAiMood(null);
      return;
    }
    if (AI_MOOD_CACHE[key]) {
      setAiMood(AI_MOOD_CACHE[key]);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const r = await fetch("/api/agent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, mode: "mood" }),
        });
        if (!r.ok) throw new Error("fail");
        const d = await r.json();
        AI_MOOD_CACHE[key] = d.mood;
        if (!cancelled) setAiMood(d.mood);
      } catch (e) {
        if (!cancelled) setAiMood(null);
      }
    }, 1400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text]);

  // الأولوية: اقتراح الوكيل ثم قراءة المعنى ثم الكلمات البسيطة
  const mood = (agent && agent.mood) || aiMood || detectMood(text);
  const style = MOOD_STYLES[mood];

  const askAgent = async () => {
    if (!text.trim()) return;
    setLoading(true);
    setAgentError("");
    setAgent(null);
    try {
      const r = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mode: "suggest" }),
      });
      if (!r.ok) throw new Error("fail");
      setAgent(await r.json());
    } catch (e) {
      setAgentError("fail");
    } finally {
      setLoading(false);
    }
  };

  const speak = (message, onDone) => {
    if (!message || !message.trim()) return;

    setNoVoice(false);

    // Play the visual lip-sync immediately so the character always reacts,
    // even on browsers/devices where audio playback silently fails.
    setRecording(true);
    const estimatedMs = Math.min(6000, Math.max(1400, message.length * 70));
    const stopVisual = setTimeout(() => setRecording(false), estimatedMs);

    const finish = () => {
      clearTimeout(stopVisual);
      setRecording(false);
      if (onDone) onDone();
    };

    const ok = speakText(message, {
      onStart: () => {
        clearTimeout(stopVisual);
        setRecording(true);
      },
      onEnd: finish,
      // الصوت لم يبدأ حتى بعد إعادة المحاولة: نبلّغ المستخدمة بدل الصمت
      onFail: () => {
        setNoVoice(true);
        setTimeout(finish, 1200);
      },
    });

    if (!ok) {
      // المتصفح لا يدعم النطق أصلاً
      setNoVoice(true);
      setTimeout(finish, estimatedMs);
    }
  };

  // زر التشغيل ▷: الروبوت ينطق نص الرسالة بصوت واضح (بدل إعادة التسجيل الخام الذي قد يكون تشويشاً)
  const handlePlay = () => {
    if (playing || recording) {
      stopPlay();
      stopSpeaking();
      setRecording(false);
      return;
    }
    if (text.trim()) speak(text);
    else playVoice();
  };

  // ينطق الروبوت الرسالة تلقائياً عندما تنتهي الكتابة (توقف قصير بعد آخر حرف)،
  // أو بعد أن توقفي تسجيل صوتك، ودون الحاجة إلى ضغط أي زر. ولا يكرر النطق لنفس النص.
  const lastSpokenRef = useRef("");
  useEffect(() => {
    const msg = text.trim();
    if (!msg) {
      lastSpokenRef.current = "";
      return;
    }
    if (listening || msg.length < 2 || msg === lastSpokenRef.current) return;
    const timer = setTimeout(() => {
      lastSpokenRef.current = msg;
      speak(msg);
    }, 1600);
    return () => clearTimeout(timer);
  }, [text, listening]);

  // الميكروفون: يسجّل صوتك (اضغطي للبدء، واضغطي ثانية للإيقاف)
  const handleMicClick = () => {
    if (listening) {
      stopVoice();
      return;
    }
    stopSpeaking();
    setRecording(false);
    startVoice();
  };

  const handleSend = () => {
    if (voice) {
      const finish = () => {
        setSent(true);
        setText("");
        setAgent(null);
        clearVoice();
        setTimeout(() => setSent(false), 1600);
      };
      if (text.trim()) speak(text, finish);
      else playVoice(finish);
      return;
    }
    if (!text.trim()) return;
    speak(text, () => {
      setSent(true);
      setText("");
      setAgent(null);
      setTimeout(() => setSent(false), 1600);
    });
  };

  const busy = playing || recording;

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div style={{ padding: "14px 16px 6px", background: TOKENS.card, borderBottom: `1px solid ${TOKENS.parchmentDeep}` }}>
        <div style={{ fontFamily: "Baloo 2, sans-serif", fontWeight: 700, fontSize: 15, color: TOKENS.ink }}>
          {t.title}
        </div>
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 20, background: `${style.hue}26`, transition: "background 0.6s ease" }}>
        <SpiritFace size={92} mood={mood} speaking={recording || playing} />
        <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 12, color: TOKENS.inkSoft }}>
          {sent ? t.sent : copied ? t.copied : saved ? t.saved : listening ? t.listening : recording ? t.speaking : t.caption}
        </div>

        {noVoice && (
          <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 10.5, color: TOKENS.emberDeep, textAlign: "center", maxWidth: 240, direction: dir }}>
            {t.noVoice}
          </div>
        )}

        {agentError && (
          <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 10.5, color: TOKENS.emberDeep, textAlign: "center", maxWidth: 240, direction: "rtl" }}>
            {t.error}
          </div>
        )}

        {micError && (
          <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 10.5, color: TOKENS.emberDeep, textAlign: "center", maxWidth: 240, direction: dir }}>
            {t.micError}
          </div>
        )}

        {agent && agent.suggestion && agent.confidence >= 0.5 && (
          <div style={{ background: TOKENS.card, borderRadius: 14, padding: 12, maxWidth: 260, direction: dir, textAlign: "start", boxShadow: "0 2px 10px rgba(62,58,52,0.08)" }}>
            <div style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: 13, color: TOKENS.ink, lineHeight: 1.6 }}>
              {agent.suggestion}
            </div>
            <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 10, color: TOKENS.inkSoft, marginTop: 4 }}>
              {agent.reason}
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
              <button
                onClick={() => { setText(agent.suggestion); setAgent(null); }}
                style={{ flex: 1, border: "none", borderRadius: 14, padding: "7px 0", background: TOKENS.leaf, color: "#fff", fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: 11, cursor: "pointer" }}
              >
                {t.useIt}
              </button>
              <button
                onClick={() => setAgent(null)}
                style={{ flex: 1, border: `1.5px solid ${TOKENS.parchmentDeep}`, borderRadius: 14, padding: "7px 0", background: "transparent", color: TOKENS.inkSoft, fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: 11, cursor: "pointer" }}
              >
                {t.keep}
              </button>
            </div>
          </div>
        )}

        {agent && agent.confidence < 0.5 && (
          <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 10.5, color: TOKENS.inkSoft, textAlign: "center", maxWidth: 240, direction: "rtl" }}>
            {t.unsure}
          </div>
        )}
      </div>

      <div style={{ padding: "10px 14px 16px", background: TOKENS.card, borderTop: `1px solid ${TOKENS.parchmentDeep}` }}>
        {voice && !listening && (
          <div style={{ display: "flex", alignItems: "center", gap: 10, background: TOKENS.parchment, borderRadius: 20, padding: "6px 10px", marginBottom: 8, direction: dir }}>
            <button
              onClick={handlePlay}
              title={t.play}
              aria-label={t.play}
              style={{ width: 30, height: 30, borderRadius: "50%", border: "none", background: busy ? TOKENS.emberDeep : TOKENS.leaf, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, padding: 0 }}
            >
              {busy ? <Pause size={13} color="#fff" /> : <Play size={13} color="#fff" />}
            </button>
            <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 2, height: 22, direction: "ltr" }}>
              {[6, 12, 8, 16, 10, 18, 7, 14, 20, 9, 15, 11, 19, 8, 13, 17, 6, 12, 10, 16].map((h, i) => (
                <span key={i} style={{ width: 3, height: h, borderRadius: 2, background: busy ? TOKENS.emberDeep : TOKENS.inkSoft, opacity: busy ? 1 : 0.45, transition: "opacity 0.3s" }} />
              ))}
            </div>
            <span style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: 10.5, color: TOKENS.inkSoft }}>{t.voiceMsg}</span>
            <button
              onClick={clearVoice}
              title={t.del}
              aria-label={t.del}
              style={{ width: 22, height: 22, borderRadius: "50%", border: "none", background: "transparent", color: TOKENS.inkSoft, fontSize: 13, cursor: "pointer", padding: 0, lineHeight: 1 }}
            >
              ✕
            </button>
          </div>
        )}
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ position: "relative", flex: 1, direction: dir }}>
            <input
              value={text}
              onChange={(e) => {
                // إذا بدأتِ الكتابة والميكروفون يعمل: نوقف الاستماع حتى لا يمسح التعرّفُ الصوتي ما كتبتِه
                if (listening) {
                  discardVoiceRef.current = true;
                  stopVoice();
                }
                // وإذا عدتِ للكتابة أثناء النطق نوقفه لتبدأ من جديد
                stopSpeaking();
                setRecording(false);
                setText(e.target.value);
                setAgent(null);
              }}
              onKeyDown={(e) => {
                // زر Enter/Go: ينطق فوراً (وهو أضمن على آيفون لأنه ضغطة مباشرة)
                if (e.key === "Enter" && text.trim()) {
                  e.preventDefault();
                  lastSpokenRef.current = text.trim();
                  speak(text.trim());
                }
              }}
              placeholder={t.placeholder}
              style={{
                width: "100%",
                boxSizing: "border-box",
                border: `1.5px solid ${TOKENS.parchmentDeep}`,
                borderRadius: 20,
                padding: "9px 14px",
                paddingInlineEnd: 44,
                fontFamily: "Nunito, sans-serif",
                // 16px على الجوال: أقل من ذلك يجعل آيفون يكبّر الصفحة عند الكتابة فيختفي جزء منها
                fontSize: isMobile ? 16 : 12,
                outline: "none",
                background: TOKENS.parchment,
                color: TOKENS.ink,
                direction: dir,
              }}
            />
            {/* زر الذكاء الاصطناعي: شرارة ✨ بجانب الحقل، لتعرف المستخدمة أنه AI */}
            <button
              onClick={askAgent}
              disabled={loading || !text.trim()}
              title={t.aiBtn}
              aria-label={t.aiBtn}
              style={{
                position: "absolute",
                insetInlineEnd: 4,
                top: "50%",
                transform: "translateY(-50%)",
                width: 30,
                height: 30,
                borderRadius: "50%",
                border: "none",
                background: `linear-gradient(135deg, ${TOKENS.sky}, ${TOKENS.lavender})`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: loading || !text.trim() ? "default" : "pointer",
                opacity: !text.trim() && !loading ? 0.45 : 1,
                animation: text.trim() && !loading ? "aiGlow 2.4s ease-in-out infinite" : "none",
                padding: 0,
              }}
            >
              <span style={{ display: "flex", animation: loading ? "aiSpin 1.1s linear infinite" : "none" }}>
                <Sparkles size={16} color="#fff" />
              </span>
              <span
                style={{
                  position: "absolute",
                  top: -5,
                  insetInlineEnd: -3,
                  background: TOKENS.ink,
                  color: "#fff",
                  fontFamily: "Nunito, sans-serif",
                  fontWeight: 800,
                  fontSize: 7,
                  lineHeight: 1,
                  padding: "2px 3px",
                  borderRadius: 6,
                }}
              >
                AI
              </span>
            </button>
          </div>
          <button
            onClick={handleMicClick}
            title={t.micTitle}
            aria-label={t.micTitle}
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: "none",
              background: listening ? TOKENS.emberDeep : TOKENS.sky,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              boxShadow: listening ? `0 0 0 6px ${TOKENS.ember}55` : "none",
              transition: "box-shadow 0.3s ease",
              flexShrink: 0,
            }}
          >
            <Mic size={16} color="#fff" />
          </button>
          <button
            onClick={handleSend}
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: "none",
              background: TOKENS.leaf,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              flexShrink: 0,
              opacity: text.trim() || voice ? 1 : 0.5,
            }}
          >
            <Send size={15} color="#fff" />
          </button>
          <button
            onClick={handleShare}
            title={t.share}
            aria-label={t.share}
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: "none",
              background: TOKENS.ember,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: text.trim() || voice ? "pointer" : "default",
              flexShrink: 0,
              opacity: text.trim() || voice ? 1 : 0.5,
            }}
          >
            <Share2 size={15} color="#fff" />
          </button>
        </div>
        <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 9, color: TOKENS.inkSoft, textAlign: "center", marginTop: 6, direction: dir }}>
          {t.privacy}
        </div>
      </div>
    </div>
  );
}

function AlertsScreen() {
  const [urgentOn, setUrgentOn] = useState(true);
  const [repeatEvery, setRepeatEvery] = useState(2);
  const [pulse, setPulse] = useState(true);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div style={{ padding: "14px 16px 6px", background: TOKENS.card, borderBottom: `1px solid ${TOKENS.parchmentDeep}` }}>
        <div style={{ fontFamily: "Baloo 2, sans-serif", fontWeight: 700, fontSize: 15, color: TOKENS.ink }}>
          Persistent alerts
        </div>
        <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 11, color: TOKENS.inkSoft, marginTop: 2 }}>
          Urgent messages keep nudging until they're seen
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
        {urgentOn && (
          <div
            style={{
              borderRadius: 16,
              padding: "12px 14px",
              background: `linear-gradient(135deg, ${TOKENS.ember}, ${TOKENS.emberDeep})`,
              color: "#fff",
              display: "flex",
              alignItems: "center",
              gap: 10,
              boxShadow: pulse ? `0 0 0 6px ${TOKENS.ember}30` : "none",
              animation: pulse ? "alertPulse 1.6s ease-in-out infinite" : "none",
            }}
          >
            <Bell size={18} />
            <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 12, lineHeight: 1.4 }}>
              <div style={{ fontWeight: 800 }}>Urgent from أولي</div>
              <div style={{ opacity: 0.9 }}>Repeats every {repeatEvery} min until opened</div>
            </div>
          </div>
        )}

        <div style={{ background: TOKENS.card, borderRadius: 16, padding: 14 }}>
          <Row
            label="Urgent alert priority"
            sub="Break through silent mode for flagged senders"
            control={<Toggle on={urgentOn} onChange={setUrgentOn} hue={TOKENS.ember} />}
          />
          <Divider />
          <Row
            label="Repeat reminder"
            sub={`Every ${repeatEvery} min until read`}
            control={
              <div style={{ display: "flex", gap: 6 }}>
                {[1, 2, 5].map((v) => (
                  <button
                    key={v}
                    onClick={() => setRepeatEvery(v)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: "50%",
                      border: `1.5px solid ${repeatEvery === v ? TOKENS.ember : TOKENS.parchmentDeep}`,
                      background: repeatEvery === v ? TOKENS.ember : "transparent",
                      color: repeatEvery === v ? "#fff" : TOKENS.inkSoft,
                      fontSize: 10,
                      fontFamily: "Nunito, sans-serif",
                      fontWeight: 800,
                      cursor: "pointer",
                    }}
                  >
                    {v}
                  </button>
                ))}
              </div>
            }
          />
          <Divider />
          <Row
            label="Pulsing glow preview"
            sub="Visual heartbeat on the lock screen banner"
            control={<Toggle on={pulse} onChange={setPulse} hue={TOKENS.sky} />}
          />
        </div>

        <div style={{ background: TOKENS.card, borderRadius: 16, padding: 14 }}>
          <div style={{ fontFamily: "Nunito, sans-serif", fontWeight: 800, fontSize: 12, color: TOKENS.ink, marginBottom: 8 }}>
            Priority contacts
          </div>
          {["أولي", "أبو خالد", "فريق العمل"].map((n, i) => (
            <div
              key={n}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "6px 0",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <SpiritFace size={26} mood={["happy", "calm", "excited"][i]} hue={[TOKENS.sky, TOKENS.leaf, TOKENS.lavender][i]} />
                <span style={{ fontFamily: "Nunito, sans-serif", fontSize: 12, color: TOKENS.ink, direction: "rtl" }}>{n}</span>
              </div>
              <Volume2 size={13} color={TOKENS.inkSoft} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Row({ label, sub, control }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "8px 0" }}>
      <div>
        <div style={{ fontFamily: "Nunito, sans-serif", fontWeight: 700, fontSize: 12.5, color: TOKENS.ink }}>{label}</div>
        <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 10.5, color: TOKENS.inkSoft, marginTop: 1 }}>{sub}</div>
      </div>
      {control}
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: TOKENS.parchmentDeep }} />;
}

function Toggle({ on, onChange, hue }) {
  return (
    <button
      onClick={() => onChange(!on)}
      style={{
        width: 40,
        height: 22,
        borderRadius: 12,
        border: "none",
        background: on ? hue : "#DDD5C0",
        position: "relative",
        cursor: "pointer",
        transition: "background 0.25s ease",
        flexShrink: 0,
      }}
    >
      <span
        style={{
          position: "absolute",
          top: 2,
          left: on ? 20 : 2,
          width: 18,
          height: 18,
          borderRadius: "50%",
          background: "#fff",
          transition: "left 0.25s ease",
          boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
        }}
      />
    </button>
  );
}

const GLOBAL_CSS = `
        @import url('${FONT_IMPORT_URL}');
        html, body { scrollbar-width: none; -ms-overflow-style: none; }
        html::-webkit-scrollbar, body::-webkit-scrollbar { display: none; width: 0; height: 0; }
        @keyframes auraPulse {
          0%, 100% { opacity: 0.6; transform: scale(1); }
          50% { opacity: 1; transform: scale(1.08); }
        }
        @keyframes bodyBob {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes bar {
          0%, 100% { height: 4px; }
          50% { height: 18px; }
        }
        @keyframes alertPulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(232,147,92,0.35); }
          50% { box-shadow: 0 0 0 8px rgba(232,147,92,0); }
        }
        @keyframes stompLeg {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(3px); }
        }
        @keyframes headNod {
          0%, 100% { transform: rotate(0deg) translateY(0); }
          50% { transform: rotate(3deg) translateY(2px); }
        }
        @keyframes aiGlow {
          0%, 100% { box-shadow: 0 0 0 0 rgba(126,200,222,0.55); }
          50% { box-shadow: 0 0 0 6px rgba(126,200,222,0); }
        }
        @keyframes aiSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes headTiltSway {
          0%, 100% { transform: rotate(-7deg); }
          50% { transform: rotate(-11deg); }
        }
      `;

export default function NabdhApp() {
  const [tab, setTab] = useState("chat");
  const screenLabel = { chat: "Chat", compose: "Compose", alerts: "Alerts" }[tab];

  // أول لمسة أو ضغطة مفتاح في الصفحة: "نفتح" الصوت في المتصفح (آيفون وبعض المتصفحات تمنع الكلام قبل أي تفاعل)
  useEffect(() => {
    const unlock = () => {
      try {
        if ("speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(" ");
          u.volume = 0;
          window.speechSynthesis.speak(u);
        }
      } catch (e) {}
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const screens = (
    <>
      {tab === "chat" && <ChatScreen />}
      {tab === "compose" && <ComposeScreen />}
      {tab === "alerts" && <AlertsScreen />}
    </>
  );

  return (
    <div
      style={{
        minHeight: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 18,
        padding: 24,
        background: `radial-gradient(circle at 20% 10%, ${TOKENS.lavender}22, transparent 55%), radial-gradient(circle at 80% 90%, ${TOKENS.sky}22, transparent 55%), ${TOKENS.parchmentDeep}`,
        fontFamily: "Nunito, sans-serif",
      }}
    >
      <style>{GLOBAL_CSS}</style>

      <div style={{ textAlign: "center" }}>
        <div style={{ fontFamily: "Baloo 2, sans-serif", fontWeight: 700, fontSize: 22, color: TOKENS.ink }}>
          نبض <span style={{ color: TOKENS.skyDeep }}>Nabdh</span>
        </div>
        <div style={{ fontFamily: "Nunito, sans-serif", fontSize: 11.5, color: TOKENS.inkSoft }}>
          Messages that speak with feeling
        </div>
      </div>

      <PhoneChrome statusLabel={screenLabel}>
        {screens}
        <TabBar active={tab} setActive={setTab} />
      </PhoneChrome>
    </div>
  );
}
