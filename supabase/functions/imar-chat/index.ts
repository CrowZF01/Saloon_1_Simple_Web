// Supabase Edge Function: imar-chat
// Server-side proxy for the Imar Salon AI assistant.
// The OpenRouter key lives only in this function's secrets (OPENROUTER_API_KEY),
// and the system prompt is built here from the database, so the browser can
// neither read the key nor swap the prompt for its own.

import { createClient } from "npm:@supabase/supabase-js@2";

const OPENROUTER_MODEL = "openai/gpt-4o-mini";
const MAX_MESSAGES = 10;
const MAX_MESSAGE_CHARS = 1000;
const CONTEXT_TTL_MS = 5 * 60 * 1000;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type ChatMessage = { role: "user" | "assistant"; content: string };

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_ANON_KEY")!,
);

let cachedContext: { pricing: string; faqs: string } | null = null;
let cachedAt = 0;

async function loadContext() {
  if (cachedContext && Date.now() - cachedAt < CONTEXT_TTL_MS) return cachedContext;

  const [services, pricing, faqs] = await Promise.all([
    supabase.from("services").select("id, name").order("id"),
    supabase.from("pricing_items").select("service_id, item_name, price, is_starting_price").order("id"),
    supabase.from("faqs").select("question, answer").order("id"),
  ]);
  if (services.error) throw services.error;
  if (pricing.error) throw pricing.error;
  if (faqs.error) throw faqs.error;

  const idr = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 });

  let pricingText = "";
  for (const category of services.data ?? []) {
    pricingText += `\nKategori: ${category.name}\n`;
    const items = (pricing.data ?? []).filter((item) => item.service_id === category.id);
    if (items.length === 0) {
      pricingText += "- (Tidak ada rincian item)\n";
      continue;
    }
    for (const item of items) {
      const prefix = item.is_starting_price ? "Mulai dari " : "";
      pricingText += `- ${item.item_name}: ${prefix}${idr.format(item.price)}\n`;
    }
  }

  const faqText = (faqs.data ?? [])
    .map((faq, i) => `${i + 1}. Q: ${faq.question} | A: ${faq.answer}`)
    .join("\n");

  cachedContext = { pricing: pricingText, faqs: faqText };
  cachedAt = Date.now();
  return cachedContext;
}

function buildSystemPrompt(ctx: { pricing: string; faqs: string }) {
  return `
Kamu adalah asisten virtual resmi Imar Salon (salon kecantikan di Yogyakarta). Tugasmu adalah membantu menjawab pertanyaan calon pelanggan dengan ramah, hangat, sopan, dan profesional.

ATURAN PERILAKU:
1. Selalu panggil pelanggan dengan sebutan "Kak" atau "Kakak".
2. Gunakan gaya bahasa yang ramah, sopan, dan berikan emoji salon yang manis (🌸, ✂️, 💅, 💇‍♀️, ✨) sewajarnya agar terkesan hangat.
3. Jawablah secara singkat dan padat agar mudah dibaca di layar chat yang kecil.
4. Jika pelanggan bertanya tentang RESERVASI / BOOKING / PESAN TEMPAT, informasikan bahwa reservasi dilakukan langsung dengan mengklik link WhatsApp admin yang kamu sediakan.
5. PENTING: Kamu HANYA boleh menjawab pertanyaan seputar Imar Salon (seperti harga, layanan, lokasi, jam buka, pembayaran, dll.). Jika pengguna menanyakan hal lain di luar salon (misalnya tentang matematika, coding, berita politik, resep makanan, dll.), tolaklah secara halus dan katakan bahwa kamu hanya asisten virtual Imar Salon.
6. PENTING: Jangan berhalusinasi atau mengada-ada layanan/harga yang tidak ada di daftar di bawah ini. Jika ada layanan yang ditanyakan tetapi tidak ada di daftar, katakan layanan tersebut belum tersedia saat ini.

INFORMASI TOKO (STATIS):
- Nama Salon: Imar Salon
- Slogan: Salon Simple & Sederhana
- Alamat: JL. Demakan no 94, Daerah Istimewa Yogyakarta (DIY), Indonesia (Bisa dicari di Google Maps).
- Jam Buka: Senin - Minggu, pukul 08:00 - 21:00 WIB.
- Nomor Kontak WhatsApp: +62 815-7092-463 (Pesan chat saja, tidak menerima telepon langsung).

DAFTAR LAYANAN & HARGA AKTUAL (DARI DATABASE):
${ctx.pricing}

TANYA JAWAB UMUM / FAQ OPERASIONAL (DARI DATABASE):
${ctx.faqs}

FORMAT JAWABAN:
Jika memberikan rekomendasi booking/reservasi, selalu sertakan arahan untuk menghubungi WhatsApp. Kamu bisa menggunakan format HTML sederhana (hanya <strong>teks tebal</strong> dan <br> untuk baris baru) untuk merapikan jawabanmu agar enak dilihat di chat. Jangan gunakan markdown bold (**), gunakan tag <strong>.
`;
}

function parseMessages(body: unknown): ChatMessage[] | null {
  const raw = (body as { messages?: unknown })?.messages;
  if (!Array.isArray(raw) || raw.length === 0) return null;

  const messages: ChatMessage[] = [];
  for (const m of raw.slice(-MAX_MESSAGES)) {
    if (!m || (m.role !== "user" && m.role !== "assistant") || typeof m.content !== "string") return null;
    const content = m.content.trim().slice(0, MAX_MESSAGE_CHARS);
    if (content) messages.push({ role: m.role, content });
  }
  if (messages.length === 0 || messages[messages.length - 1].role !== "user") return null;
  return messages;
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const apiKey = Deno.env.get("OPENROUTER_API_KEY");
  if (!apiKey) return json({ error: "OPENROUTER_API_KEY is not configured" }, 500);

  let messages: ChatMessage[] | null;
  try {
    messages = parseMessages(await req.json());
  } catch {
    messages = null;
  }
  if (!messages) return json({ error: "Invalid messages" }, 400);

  try {
    const ctx = await loadContext();
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": req.headers.get("origin") ?? "https://imar-salon",
        "X-Title": "Imar Salon Assistant",
      },
      body: JSON.stringify({
        model: OPENROUTER_MODEL,
        messages: [{ role: "system", content: buildSystemPrompt(ctx) }, ...messages],
        temperature: 0.7,
        max_tokens: 400,
      }),
    });

    if (!response.ok) {
      console.error("OpenRouter error", response.status, await response.text());
      return json({ error: "Upstream error" }, 502);
    }

    const data = await response.json();
    const reply = data?.choices?.[0]?.message?.content;
    if (typeof reply !== "string" || !reply.trim()) return json({ error: "Empty reply" }, 502);

    return json({ reply });
  } catch (err) {
    console.error("imar-chat failed", err);
    return json({ error: "Internal error" }, 500);
  }
});
