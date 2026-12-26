import { supabase } from '../connection/supabase.js';
import { escapeHtml } from './escape.js';

// The OpenRouter call and the system prompt live in the `imar-chat` Supabase
// Edge Function (supabase/functions/imar-chat), so no API key reaches the browser.
const CHAT_FUNCTION = 'imar-chat';
const MAX_HISTORY = 10;

let chatHistory = [];

function injectChatWidget() {
    const isSubPage = window.location.pathname.includes('/pages/');

    const renderWidget = () => {
        if (document.getElementById('imar-assistant-widget')) return;

        const widgetContainer = document.createElement('div');
        widgetContainer.id = 'imar-assistant-widget';

        const logoSrc = isSubPage ? '../assets/logo_imar.webp' : 'assets/logo_imar.webp';

        widgetContainer.innerHTML = `
            <div class="assistant-chat-window" id="assistantChatWindow">
                <div class="assistant-chat-header">
                    <div class="assistant-info">
                        <img src="${logoSrc}" alt="Avatar Imar" class="assistant-avatar">
                        <div class="assistant-status-details">
                            <h4>Asisten Imar Salon</h4>
                            <div class="assistant-status">
                                <span class="assistant-status-dot"></span>
                                <span>Aktif</span>
                            </div>
                        </div>
                    </div>
                    <button class="assistant-close-btn" id="assistantCloseBtn" title="Tutup Chat">
                        <svg viewBox="0 0 24 24">
                            <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/>
                        </svg>
                    </button>
                </div>

                <div class="assistant-chat-messages" id="assistantMessages">
                    <div class="assistant-message assistant-message-received">
                        Halo Kak! Selamat datang di <strong>Imar Salon</strong>. 🌸<br><br>Saya asisten virtual Anda di sini. Ada yang bisa saya bantu terkait daftar layanan, harga, lokasi, atau jam buka kami?
                    </div>
                </div>

                <div class="assistant-quick-replies" id="assistantQuickReplies">
                    <button class="assistant-quick-reply-btn" data-question="Daftar harga layanan Imar Salon">✂️ Daftar Harga</button>
                    <button class="assistant-quick-reply-btn" data-question="Di mana alamat lokasinya?">📍 Alamat & Lokasi</button>
                    <button class="assistant-quick-reply-btn" data-question="Bagaimana cara reservasi?">📅 Cara Booking</button>
                    <button class="assistant-quick-reply-btn" data-question="Bisa bayar pakai apa saja?">💳 Pembayaran</button>
                </div>

                <form class="assistant-chat-input-form" id="assistantInputForm">
                    <input type="text" class="assistant-chat-input" id="assistantInput" placeholder="Tulis pertanyaan Anda..." required autocomplete="off">
                    <button type="submit" class="assistant-send-btn" title="Kirim">
                        <svg viewBox="0 0 24 24">
                            <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/>
                        </svg>
                    </button>
                </form>
            </div>

            <button class="assistant-chat-toggle" id="assistantToggleBtn" title="Tanya Asisten Virtual">
                <svg viewBox="0 0 24 24">
                    <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H5.2L4 17.2V4h16v12z"/>
                </svg>
            </button>
        `;

        document.body.appendChild(widgetContainer);
        setupEventListeners();

        setTimeout(() => {
            const chatWindow = document.getElementById('assistantChatWindow');
            if (chatWindow) {
                chatWindow.style.transition = 'all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1)';
            }
        }, 100);
    };

    renderWidget();
}

function setupEventListeners() {
    const toggleBtn = document.getElementById('assistantToggleBtn');
    const closeBtn = document.getElementById('assistantCloseBtn');
    const chatWindow = document.getElementById('assistantChatWindow');
    const inputForm = document.getElementById('assistantInputForm');
    const inputField = document.getElementById('assistantInput');
    const quickReplyBtns = document.querySelectorAll('.assistant-quick-reply-btn');

    toggleBtn.addEventListener('click', () => {
        chatWindow.classList.toggle('active');
        if (chatWindow.classList.contains('active')) {
            inputField.focus();
        }
    });

    closeBtn.addEventListener('click', () => {
        chatWindow.classList.remove('active');
    });

    inputForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = inputField.value.trim();
        if (!text) return;

        handleUserMessage(text);
        inputField.value = '';
    });

    quickReplyBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const question = btn.getAttribute('data-question');
            handleUserMessage(question);
        });
    });
}

function appendMessage(text, sender, isHtml = false) {
    const container = document.getElementById('assistantMessages');
    const msgElement = document.createElement('div');
    msgElement.className = `assistant-message ${sender === 'user' ? 'assistant-message-sent' : 'assistant-message-received'}`;

    if (isHtml) {
        msgElement.innerHTML = text;
    } else {
        msgElement.textContent = text;
    }

    container.appendChild(msgElement);
    container.scrollTop = container.scrollHeight;
}

function showTypingIndicator() {
    const container = document.getElementById('assistantMessages');
    const indicator = document.createElement('div');
    indicator.className = 'assistant-typing-indicator';
    indicator.id = 'assistantTypingIndicator';
    indicator.innerHTML = `
        <span class="assistant-typing-dot"></span>
        <span class="assistant-typing-dot"></span>
        <span class="assistant-typing-dot"></span>
    `;
    container.appendChild(indicator);
    container.scrollTop = container.scrollHeight;
}

function removeTypingIndicator() {
    const indicator = document.getElementById('assistantTypingIndicator');
    if (indicator) {
        indicator.remove();
    }
}

function trimHistory() {
    while (chatHistory.length > MAX_HISTORY) chatHistory.shift();
}

async function handleUserMessage(messageText) {
    appendMessage(messageText, 'user');

    chatHistory.push({ role: "user", content: messageText });
    trimHistory();

    showTypingIndicator();
    const rawReply = await getAiResponse();
    removeTypingIndicator();

    if (rawReply === null) {
        // Drop the unanswered question so the next request does not carry it twice.
        chatHistory.pop();
        appendMessage(`Maaf Kak, saat ini jaringan saya sedang sibuk. Silakan hubungi kami langsung via WhatsApp untuk pertanyaan darurat ya! 🌸${WHATSAPP_CTA_HTML}`, 'assistant', true);
        return;
    }

    appendMessage(formatAiReply(rawReply), 'assistant', true);

    chatHistory.push({ role: "assistant", content: rawReply });
    trimHistory();
}

const WHATSAPP_CTA_HTML = `
    <br>
    <a href="https://wa.me/628157092463?text=Halo%20Imar%20Salon,%20saya%20ingin%20melakukan%20reservasi..." target="_blank" rel="noopener" class="assistant-whatsapp-cta-bubble">
        <svg viewBox="0 0 24 24">
            <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946C.06 5.348 5.397.01 12.008.01c3.202.001 6.212 1.246 8.477 3.513 2.262 2.268 3.507 5.28 3.505 8.484-.004 6.657-5.34 11.997-11.953 11.997-2.005-.001-3.973-.502-5.724-1.458L0 24zm6.59-4.846c1.6.95 3.188 1.449 4.825 1.451 5.436 0 9.86-4.37 9.864-9.799.002-2.63-1.023-5.101-2.885-6.97C16.388 1.966 13.92 .941 11.99.94c-5.439 0-9.865 4.37-9.87 9.8-.001 1.748.463 3.456 1.343 4.966l-.993 3.626 3.73-.978zM16.51 14.88c-.28-.14-1.658-.818-1.916-.912-.258-.094-.446-.14-.633.14-.188.28-.727.912-.89 1.099-.163.188-.326.21-.606.07-.28-.14-1.182-.435-2.251-1.39-.83-.74-1.39-1.654-1.553-1.934-.163-.28-.018-.431.122-.571.125-.125.28-.326.42-.49.14-.163.188-.28.28-.467.094-.188.047-.35-.023-.49-.07-.14-.633-1.523-.867-2.087-.228-.548-.46-.474-.633-.483-.163-.008-.35-.01-.537-.01-.188 0-.49.07-.747.35-.258.28-.983.959-.983 2.339 0 1.38 1.004 2.71 1.144 2.897.14.188 1.977 3.019 4.79 4.23.67.288 1.192.46 1.6.592.673.214 1.285.184 1.768.111.539-.08 1.658-.677 1.89-1.332.233-.654.233-1.215.163-1.332-.07-.116-.258-.186-.538-.326z"/>
        </svg>
        Hubungi via WhatsApp
    </a>
`;

/**
 * Turns the model's text into safe HTML: everything is escaped first, then only
 * <strong> and <br> (which the prompt allows) are restored.
 */
function formatAiReply(rawReply) {
    let html = escapeHtml(rawReply)
        .replace(/&lt;(\/?)strong&gt;/gi, '<$1strong>')
        .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
        .replace(/\*\*([\s\S]*?)\*\*/g, '<strong>$1</strong>');

    html = html.replace(/(\s+-\s+)/g, (match, p1, offset, string) => {
        const before = string.slice(Math.max(0, offset - 15), offset).trim();
        const after = string.slice(offset + match.length, offset + match.length + 15).trim();

        const isTimeRange = /\d{2}[:\.]\d{2}$/.test(before) && /^\d{2}[:\.]\d{2}/.test(after);
        const dayNames = /senin|selasa|rabu|kamis|jumat|sabtu|minggu/i;
        const isDayRange = dayNames.test(before) && dayNames.test(after);

        if (isTimeRange || isDayRange) {
            return match;
        }

        if (before.endsWith('<br>')) {
            return ' - ';
        }

        return '<br>- ';
    });

    const lowerReply = rawReply.toLowerCase();
    if (lowerReply.includes("reservasi") || lowerReply.includes("booking") || lowerReply.includes("wa.me") || lowerReply.includes("hubungi whatsapp")) {
        html += WHATSAPP_CTA_HTML;
    }

    return html;
}

/** Returns the model's reply text, or null when the assistant is unreachable. */
async function getAiResponse() {
    try {
        const { data, error } = await supabase.functions.invoke(CHAT_FUNCTION, {
            body: { messages: chatHistory }
        });

        if (error) throw error;
        if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
            throw new Error('Balasan kosong dari asisten');
        }
        // Daftar FAQ di prompt memakai format "Q: ... | A: ...", dan model kadang ikut menulis "A:"
        return data.reply.replace(/^\s*A:\s*/i, '');
    } catch (err) {
        console.error("Gagal menghubungi asisten Imar Salon:", err);
        return null;
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectChatWidget);
} else {
    injectChatWidget();
}
