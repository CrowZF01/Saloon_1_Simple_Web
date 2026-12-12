import { supabase } from "../connection/supabase.js";
import { escapeHtml, safeHttpUrl } from "./escape.js";

/**
 * Converts a timestamp (ISO string / Date) to a human-readable relative time.
 * e.g. "3 weeks ago", "2 months ago", "1 year ago"
 * This runs on the client every page load, so it's always accurate.
 */
function timeAgo(dateInput) {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (isNaN(date)) return dateInput; // fallback: return as-is if not a valid date

  const now = new Date();
  const seconds = Math.floor((now - date) / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const weeks = Math.floor(days / 7);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);

  if (seconds < 60) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? "s" : ""} ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? "s" : ""} ago`;
  if (days < 7) return `${days} day${days > 1 ? "s" : ""} ago`;
  if (weeks < 5) return `${weeks} week${weeks > 1 ? "s" : ""} ago`;
  if (months < 12) return `${months} month${months > 1 ? "s" : ""} ago`;
  return `${years} year${years > 1 ? "s" : ""} ago`;
}

function getAvatarColor(name) {
  const colors = [
    "#0f9d58", // Green
    "#db4437", // Red
    "#f4b400", // Yellow/Orange
    "#4285f4", // Blue
    "#ab47bc", // Purple
    "#00acc1", // Cyan
    "#ff7043", // Deep Orange
    "#78909c", // Grey Blue
  ];
  let hash = 0;
  if (name) {
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
  }
  const index = Math.abs(hash) % colors.length;
  return colors[index];
}

function getAvatarHtml(name, avatar) {
  const initial = escapeHtml(name ? name.charAt(0).toUpperCase() : "U");
  const color = getAvatarColor(name);
  const avatarUrl = safeHttpUrl(avatar);
  if (avatarUrl) {
    return `<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(name)}" class="reviewer-img" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';">
                <div class="initials-avatar" style="background-color: ${color}; display:none;">${initial}</div>`;
  }
  return `<div class="initials-avatar" style="background-color: ${color}; display:flex;">${initial}</div>`;
}

function generateStars(rating) {
  const fullStars = Math.floor(rating);
  let starsHtml = "";
  for (let i = 0; i < 5; i++) {
    if (i < fullStars) {
      starsHtml += `<span class="star-icon full">&#9733;</span>`;
    } else {
      starsHtml += `<span class="star-icon empty">&#9733;</span>`;
    }
  }
  return starsHtml;
}

function createReviewCard(review, index = 0, addReveal = false) {
  const card = document.createElement("div");
  const delayClass = index > 0 ? ` delay-${Math.min(index % 4, 4)}` : "";
  card.className = addReveal ? `review-card reveal${delayClass}` : "review-card";
  card.innerHTML = `
        <div class="review-card-header">
            <div class="reviewer-info">
                <div class="reviewer-avatar">
                    ${getAvatarHtml(review.name, review.avatar)}
                </div>
                <div class="reviewer-meta">
                    <span class="reviewer-name">${escapeHtml(review.name)}</span>
                    <span class="review-date">${escapeHtml(timeAgo(review.date))}</span>
                </div>
            </div>
            <img class="google-logo" src="https://cdn.trustindex.io/assets/platform/Google/icon.svg" alt="Google">
        </div>
        <div class="review-rating-row">
            <div class="stars-container">
                ${generateStars(Number(review.rating) || 0)}
            </div>
            <span class="verified-badge" title="Verified Google Review">
                <svg viewBox="0 0 24 24" class="verified-svg">
                    <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
                </svg>
            </span>
        </div>
        <p class="review-content-text">${escapeHtml(review.review_text)}</p>
    `;
  return card;
}

/**
 * Cuts long reviews to five lines (CSS `.is-clamped`) and adds a toggle button,
 * but only for texts that actually overflow once rendered.
 */
function setupReadMore(container) {
  container.querySelectorAll(".review-content-text").forEach((text) => {
    text.classList.add("is-clamped");
    if (text.scrollHeight <= text.clientHeight + 1) {
      text.classList.remove("is-clamped");
      return;
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "review-read-more";
    btn.textContent = "Baca selengkapnya";
    btn.setAttribute("aria-expanded", "false");
    btn.addEventListener("click", () => {
      const expanded = !text.classList.toggle("is-clamped");
      btn.textContent = expanded ? "Tutup" : "Baca selengkapnya";
      btn.setAttribute("aria-expanded", String(expanded));
    });
    text.after(btn);
  });
}

function renderHeaderBar(container) {
  if (!container) return;
  container.innerHTML = `
        <div class="reviews-header-bar">
            <div class="reviews-header-left">
                <span class="google-brand-text">
                    <span style="color:#4285F4">G</span><span style="color:#EA4335">o</span><span style="color:#FBBC05">o</span><span style="color:#4285F4">g</span><span style="color:#34A853">l</span><span style="color:#EA4335">e</span>
                </span>
                <span class="excellent-text">Excellent</span>
                <div class="header-stars">
                    <span class="star-icon full">&#9733;</span>
                    <span class="star-icon full">&#9733;</span>
                    <span class="star-icon full">&#9733;</span>
                    <span class="star-icon full">&#9733;</span>
                    <span class="star-icon full">&#9733;</span>
                </div>
                <span class="header-rating-score">4.8</span>
                <span class="header-reviews-count">| 140 reviews</span>
            </div>
            <a href="https://search.google.com/local/writereview?placeid=ChIJyZQVBthZei4RzENk6aTyZ5Y" target="_blank" class="write-review-btn">Write a review</a>
        </div>
    `;
}

async function loadReviews() {
  // Check if on Beranda (carousel) or Review page (grid)
  const carouselTrack = document.getElementById("reviews-carousel-track");
  const carouselHeader = document.getElementById("reviews-carousel-header");
  const gridContainer = document.getElementById("reviews-grid-container");
  const gridHeader = document.getElementById("reviews-grid-header");

  if (!carouselTrack && !gridContainer) return;

  try {
    console.log("Mengambil ulasan dari Supabase...");
    const { data: reviews, error } = await supabase
      .from("reviews")
      .select("*")
      .order("date", { ascending: false });

    if (error) throw error;

    if (carouselHeader) renderHeaderBar(carouselHeader);
    if (gridHeader) renderHeaderBar(gridHeader);

    if (reviews && reviews.length > 0) {
      // Render to Beranda Carousel
      if (carouselTrack) {
        carouselTrack.innerHTML = "";
        const homeReviews = reviews.slice(0, 6);
        homeReviews.forEach((review) => {
          carouselTrack.appendChild(createReviewCard(review));
        });
        setupReadMore(carouselTrack);
        setupCarousel();
      }

      // Render to Review Page Grid
      if (gridContainer) {
        gridContainer.innerHTML = "";
        reviews.forEach((review, idx) => {
          gridContainer.appendChild(createReviewCard(review, idx, true));
        });
        setupReadMore(gridContainer);
        if (window.observeRevealElements) {
          window.observeRevealElements(gridContainer);
        }
      }
    } else {
      if (carouselTrack) {
        carouselTrack.innerHTML = '<div class="reviews-loading">Belum ada ulasan.</div>';
      }
      if (gridContainer) {
        gridContainer.innerHTML = '<div class="reviews-loading">Belum ada ulasan.</div>';
      }
    }
  } catch (err) {
    console.error("Gagal memuat ulasan dari Supabase:", err);
    if (carouselTrack) {
      carouselTrack.innerHTML = '<div class="reviews-loading">Gagal memuat ulasan.</div>';
    }
    if (gridContainer) {
      gridContainer.innerHTML = '<div class="reviews-loading">Gagal memuat ulasan.</div>';
    }
  }
}

function setupCarousel() {
  const track = document.getElementById("reviews-carousel-track");
  const prevBtn = document.querySelector(".carousel-control.prev");
  const nextBtn = document.querySelector(".carousel-control.next");
  if (!track || !prevBtn || !nextBtn) return;

  const getCardWidth = () => {
    const firstCard = track.firstElementChild;
    if (!firstCard) return 0;
    const trackStyle = window.getComputedStyle(track);
    const gap =
      parseFloat(trackStyle.columnGap) || parseFloat(trackStyle.gap) || 0;
    return firstCard.offsetWidth + gap;
  };

  nextBtn.addEventListener("click", () => {
    const cardWidth = getCardWidth();
    track.scrollBy({
      left: cardWidth,
      behavior: "smooth",
    });
  });

  prevBtn.addEventListener("click", () => {
    const cardWidth = getCardWidth();
    track.scrollBy({
      left: -cardWidth,
      behavior: "smooth",
    });
  });

  // Auto slide every 6 seconds; pauses while the user hovers or touches the track.
  let autoSlideInterval = null;

  const autoSlide = () => {
    const cardWidth = getCardWidth();
    if (cardWidth === 0) return;
    const isEnd =
      track.scrollLeft + track.clientWidth >= track.scrollWidth - 15;
    if (isEnd) {
      track.scrollTo({
        left: 0,
        behavior: "smooth",
      });
    } else {
      track.scrollBy({
        left: cardWidth,
        behavior: "smooth",
      });
    }
  };

  const stopAutoSlide = () => {
    clearInterval(autoSlideInterval);
    autoSlideInterval = null;
  };

  const startAutoSlide = () => {
    stopAutoSlide();
    autoSlideInterval = setInterval(autoSlide, 6000);
  };

  startAutoSlide();

  track.addEventListener("mouseenter", stopAutoSlide);
  track.addEventListener("mouseleave", startAutoSlide);
  track.addEventListener("touchstart", stopAutoSlide, { passive: true });
  track.addEventListener("touchend", startAutoSlide, { passive: true });
  prevBtn.addEventListener("click", startAutoSlide);
  nextBtn.addEventListener("click", startAutoSlide);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", loadReviews);
} else {
  loadReviews();
}
