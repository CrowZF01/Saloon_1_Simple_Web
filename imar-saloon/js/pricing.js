import { supabase } from '../connection/supabase.js'
import { escapeHtml } from './escape.js'

// 30000 -> "30k", sama dengan penulisan di gambar daftar harga
const shortPrice = (price) => `${Number((price / 1000).toFixed(1))}k`

/** Mengganti harga bawaan di halaman dengan harga terbaru dari Supabase. */
async function loadPricing() {
    const board = document.getElementById('price-board')
    if (!board) return

    try {
        const [services, items] = await Promise.all([
            supabase.from('services').select('id, name').order('id', { ascending: true }),
            supabase.from('pricing_items').select('service_id, item_name, price, is_starting_price').order('id', { ascending: true })
        ])
        if (services.error) throw services.error
        if (items.error) throw items.error

        const groups = (services.data || [])
            .map(service => ({ name: service.name, items: (items.data || []).filter(item => item.service_id === service.id) }))
            .filter(group => group.items.length > 0)
        if (groups.length === 0) return

        board.innerHTML = groups.map(group => `
            <div class="price-group">
                <h3>${escapeHtml(group.name)}</h3>
                <ul class="price-list">
                    ${group.items.map(item => `<li><span>${escapeHtml(item.item_name)}</span><span>${item.is_starting_price ? '<i>start</i> ' : ''}${shortPrice(item.price)}</span></li>`).join('')}
                </ul>
            </div>
        `).join('')
    } catch (err) {
        // Harga bawaan di HTML tetap tampil
        console.error('Gagal memuat harga dari Supabase:', err)
    }
}

loadPricing()
