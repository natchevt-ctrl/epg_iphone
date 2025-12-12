const BASE = "https://pvymuabszgxuegmplruq.supabase.co/functions/v1";

const countries = ["Bulgaria"]; // по-късно добавяме още, когато импортираш други държави

const els = {
  tabs: document.querySelectorAll(".tab"),
  panes: {
    now: document.getElementById("tab-now"),
    search: document.getElementById("tab-search"),
    channels: document.getElementById("tab-channels")
  },
  status: document.getElementById("status"),
  envSubtitle: document.getElementById("envSubtitle"),

  refreshBtn: document.getElementById("refreshBtn"),

  countryNow: document.getElementById("countryNow"),
  countrySearch: document.getElementById("countrySearch"),
  countryChannels: document.getElementById("countryChannels"),

  loadNowBtn: document.getElementById("loadNowBtn"),
  nowList: document.getElementById("nowList"),

  searchInput: document.getElementById("searchInput"),
  searchBtn: document.getElementById("searchBtn"),
  searchList: document.getElementById("searchList"),

  channelFilter: document.getElementById("channelFilter"),
  loadChannelsBtn: document.getElementById("loadChannelsBtn"),
  channelsList: document.getElementById("channelsList"),

  dayPicker: document.getElementById("dayPicker"),
  selectedChannel: document.getElementById("selectedChannel"),
  loadScheduleBtn: document.getElementById("loadScheduleBtn"),
  scheduleList: document.getElementById("scheduleList")
};

let selectedChannelXmltvId = null;

// --- helpers
function setStatus(s) { els.status.textContent = s; }
function qs(obj) {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k,v]) => v != null && p.set(k, String(v)));
  return p.toString();
}
function hm(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function isoStartOfDay(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0)).toISOString();
}
function isoEndOfDay(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0)).toISOString();
}

async function api(path, params) {
  const url = `${BASE}/${path}?${qs(params)}`;
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  const text = await res.text();
  if (!res.ok) throw new Error(text || `HTTP ${res.status}`);
  return text ? JSON.parse(text) : null;
}

function cardProgram(p) {
  const metaL = p.channel_xmltv_id;
  const metaR = `${hm(p.start_ts)}–${hm(p.end_ts)}`;
  const sub = p.subtitle ? `<div class="h2">${escapeHtml(p.subtitle)}</div>` : "";
  const desc = p.description ? `<div class="h2">${escapeHtml(p.description).slice(0, 280)}${p.description.length>280?"…":""}</div>` : "";
  return `
    <div class="card">
      <div class="meta"><span>${escapeHtml(metaL)}</span><span>${escapeHtml(metaR)}</span></div>
      <div class="h1">${escapeHtml(p.title)}</div>
      ${sub}
      ${desc}
    </div>
  `;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[m]));
}

function fillCountries() {
  [els.countryNow, els.countrySearch, els.countryChannels].forEach(sel => {
    sel.innerHTML = "";
    countries.forEach(c => {
      const o = document.createElement("option");
      o.value = c; o.textContent = c;
      sel.appendChild(o);
    });
  });
  els.envSubtitle.textContent = countries[0];
}

function setTab(name) {
  els.tabs.forEach(t => t.classList.toggle("active", t.dataset.tab === name));
  Object.entries(els.panes).forEach(([k, el]) => el.classList.toggle("active", k === name));
}

els.tabs.forEach(t => t.addEventListener("click", () => setTab(t.dataset.tab)));

els.refreshBtn.addEventListener("click", async () => {
  const active = [...els.tabs].find(t => t.classList.contains("active"))?.dataset.tab;
  if (active === "now") await loadNow();
  if (active === "search") await runSearch();
  if (active === "channels") await loadChannels();
});

// --- NOW
async function loadNow() {
  setStatus("Loading Now…");
  els.nowList.innerHTML = "";
  try {
    const country = els.countryNow.value;
    const data = await api("now", { country, limit: 400 });
    els.nowList.innerHTML = (data || []).map(cardProgram).join("") || `<div class="card">No live items found.</div>`;
    setStatus(`Now: ${data.length} items`);
  } catch (e) {
    els.nowList.innerHTML = `<div class="card">Error: ${escapeHtml(e.message)}</div>`;
    setStatus("Error");
  }
}
els.loadNowBtn.addEventListener("click", () => loadNow());

// --- SEARCH
async function runSearch() {
  setStatus("Searching…");
  els.searchList.innerHTML = "";
  try {
    const country = els.countrySearch.value;
    const q = els.searchInput.value.trim();
    if (!q) { setStatus("Type something to search."); return; }
    const data = await api("search", { country, q, limit: 50 });
    els.searchList.innerHTML = (data || []).map(cardProgram).join("") || `<div class="card">No results.</div>`;
    setStatus(`Search: ${data.length} results`);
  } catch (e) {
    els.searchList.innerHTML = `<div class="card">Error: ${escapeHtml(e.message)}</div>`;
    setStatus("Error");
  }
}
els.searchBtn.addEventListener("click", () => runSearch());
els.searchInput.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") runSearch();
});

// --- CHANNELS + SCHEDULE
async function loadChannels() {
  setStatus("Loading channels…");
  els.channelsList.innerHTML = "";
  try {
    const country = els.countryChannels.value;
    const q = els.channelFilter.value.trim();
    const data = await api("channels", { country, q, limit: 800 });

    els.channelsList.innerHTML = (data || []).map(ch => `
      <button class="itemBtn" data-xmltv="${escapeHtml(ch.xmltv_id)}" data-name="${escapeHtml(ch.name)}">
        ${escapeHtml(ch.name)}
        <small>${escapeHtml(ch.xmltv_id)}</small>
      </button>
    `).join("") || `<div class="card">No channels.</div>`;

    els.channelsList.querySelectorAll("button[data-xmltv]").forEach(btn => {
      btn.addEventListener("click", () => {
        selectedChannelXmltvId = btn.getAttribute("data-xmltv");
        const nm = btn.getAttribute("data-name") || selectedChannelXmltvId;
        els.selectedChannel.textContent = nm;
        els.loadScheduleBtn.disabled = !selectedChannelXmltvId;
      });
    });

    setStatus(`Channels: ${data.length}`);
  } catch (e) {
    els.channelsList.innerHTML = `<div class="card">Error: ${escapeHtml(e.message)}</div>`;
    setStatus("Error");
  }
}
els.loadChannelsBtn.addEventListener("click", () => loadChannels());

async function loadSchedule() {
  setStatus("Loading schedule…");
  els.scheduleList.innerHTML = "";
  try {
    const country = els.countryChannels.value;
    const day = els.dayPicker.value;
    if (!selectedChannelXmltvId) { setStatus("Pick a channel."); return; }
    if (!day) { setStatus("Pick a day."); return; }

    const from = isoStartOfDay(day);
    const to = isoEndOfDay(day);

    const data = await api("schedule", {
      country,
      channel: selectedChannelXmltvId,
      from,
      to,
      limit: 500
    });

    els.scheduleList.innerHTML = (data || []).map(cardProgram).join("") || `<div class="card">No schedule found.</div>`;
    setStatus(`Schedule: ${data.length} items`);
  } catch (e) {
    els.scheduleList.innerHTML = `<div class="card">Error: ${escapeHtml(e.message)}</div>`;
    setStatus("Error");
  }
}
els.loadScheduleBtn.addEventListener("click", () => loadSchedule());

// --- init
fillCountries();

// default date: today
const today = new Date();
els.dayPicker.value = today.toISOString().slice(0,10);

// PWA service worker
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
