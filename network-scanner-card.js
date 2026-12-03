{ // bloc isolé
/*
 * Network Scanner Card (FR)
 * Liste des appareils du réseau (nom, IP, fabricant) pour l'intégration Network Scanner.
 * Style verre, thème clair/sombre automatique, éditeur visuel, textes en français.
 * Auteur : Johan854 — Licence MIT
 */
const NSC_VERSION = "1.1.1";

/* === NUANCE COMMUNE v2 (cartes Johan854) === */
const GV_NUANCES = [["braise", "Braise (rouge)", "#e0524f"], ["ocean", "Océan (bleu)", "#2f8fd8"], ["lagon", "Lagon (turquoise)", "#1fb5a8"], ["foret", "Forêt (vert)", "#3fae5a"], ["lavande", "Lavande (violet)", "#8a63d8"], ["framboise", "Framboise (rose)", "#e05597"], ["ambre", "Ambre (orange)", "#e8902c"], ["ardoise", "Ardoise (neutre)", "#7d8595"]];
const GV_DEFAULTS = { nuance: "theme", intensite: 1 };
const gvAccent = (c) => {
  const p = c && c.nuance_perso;
  if (c && c.nuance === "perso") {
    if (Array.isArray(p) && p.length === 3) return "#" + p.map((v) => Math.max(0, Math.min(255, Math.round(+v || 0))).toString(16).padStart(2, "0")).join("");
    if (typeof p === "string" && /^#?[0-9a-f]{6}$/i.test(p.trim())) return "#" + p.trim().replace("#", "");
  }
  const n = GV_NUANCES.find((x) => x[0] === (c && c.nuance));
  return n ? n[2] : "var(--carte-nuance)";
};
const gvStyle = (c, dark) => {
  const i = Number(c && c.intensite), ai = Number.isFinite(i) ? Math.max(0, Math.min(2, i)) : 1;
  const m = (pct, base) => `color-mix(in srgb,var(--acc-ui) ${+(pct * ai).toFixed(1)}%,${base})`;
  const bg = dark ? `linear-gradient(160deg,${m(5, "#1b1e32")} 0%,${m(11, "#1f1b2c")} 55%,${m(22, "#1c1620")} 100%)`
    : `linear-gradient(160deg,${m(2, "#f8f9fd")} 0%,${m(5, "#eef1f8")} 55%,${m(11, "#f8f8fa")} 100%)`;
  return `--acc-ui:${gvAccent(c)};--g-bg-x:${bg};--acc-ui-x:color-mix(in srgb,var(--acc-ui) ${dark ? "80%,#fff" : "82%,#000"})`;
};
const GV_FIELDS = [
  { name: "nuance", selector: { select: { mode: "dropdown", options: [{ value: "theme", label: "Selon le thème (couleurs d'origine)" }, ...GV_NUANCES.map((n) => ({ value: n[0], label: n[1] })), { value: "perso", label: "Personnalisée" }] } } },
  { name: "nuance_perso", selector: { color_rgb: {} } },
  { name: "intensite", selector: { number: { min: 0, max: 2, step: 0.1, mode: "slider" } } }];
const GV_LABELS = { nuance: "Nuance de couleur", nuance_perso: "Couleur personnalisée (nuance « Personnalisée »)", intensite: "Intensité de la nuance" };
/* === FIN NUANCE COMMUNE === */

const NSC_TYPE_ICONS = {
  "réseau": "mdi:router-network",
  "téléphonie": "mdi:phone-voip",
  "serveur": "mdi:nas",
  "bureautique": "mdi:printer",
  "relais": "mdi:electric-switch",
  "esphome": "mdi:chip",
  "prise": "mdi:power-socket-eu",
  "tuya": "mdi:home-automation",
  "caméra": "mdi:cctv",
  "chauffage": "mdi:hvac",
  "énergie": "mdi:solar-power-variant",
  "robot": "mdi:robot-vacuum",
  "multimédia": "mdi:television-play",
  "pc": "mdi:desktop-tower-monitor",
  "téléphone": "mdi:cellphone",
  "compteur": "mdi:meter-electric",
  "électroménager": "mdi:chef-hat",
  "piscine": "mdi:pool",
  "inconnu": "mdi:help-network-outline",
};

const NSC_UNKNOWN = "Unknown Device";

function nscIpValue(ip) {
  return String(ip || "")
    .split(".")
    .reduce((acc, p) => acc * 256 + (parseInt(p, 10) || 0), 0);
}

function nscEsc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function nscTimeAgo(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d)) return "—";
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  const heure = d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  if (min < 1) return `à l'instant (${heure})`;
  if (min < 60) return `il y a ${min} min (${heure})`;
  return `à ${heure}`;
}

class NetworkScannerCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._search = "";
    this._filter = "tous";
    this._open = null;
    this._sig = "";
  }

  static getConfigElement() {
    return document.createElement("network-scanner-card-editor");
  }

  static getStubConfig() {
    return {
      entity: "sensor.network_scanner",
      last_scan_entity: "sensor.network_scanner_last_scan",
      scan_button: "button.network_scanner_scan_now",
      title: "Réseau",
      theme: "auto",
      ...GV_DEFAULTS,
      show_mac: false,
      show_vendor: true,
      group_by_type: false,
    };
  }

  setConfig(config) {
    if (!config.entity) throw new Error("Choisis l'entité du Network Scanner (sensor.network_scanner)");
    this._config = { ...NetworkScannerCard.getStubConfig(), ...config };
    this._sig = "";
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    const c = this._config;
    if (!c) return;
    const st = hass.states[c.entity];
    const ls = c.last_scan_entity ? hass.states[c.last_scan_entity] : null;
    const sig = [st?.last_updated, ls?.state, hass.themes?.darkMode].join("|");
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  getCardSize() {
    return 8;
  }

  _devices() {
    const st = this._hass?.states[this._config.entity];
    const list = (st && st.attributes.devices) || [];
    return list
      .map((d) => {
        const known = d.name && d.name !== NSC_UNKNOWN;
        const type = known && d.type && d.type !== NSC_UNKNOWN ? d.type : known ? "Autre" : "Inconnu";
        return {
          ip: d.ip || "",
          mac: (d.mac || "").toUpperCase(),
          hostname: (d.hostname || "").replace(/\.home$/, ""),
          vendor: d.vendor && d.vendor !== "Unknown" ? d.vendor : "",
          name: known ? d.name : (d.hostname || "").replace(/\.home$/, "") || "Appareil inconnu",
          known,
          type,
        };
      })
      .sort((a, b) => nscIpValue(a.ip) - nscIpValue(b.ip));
  }

  _isDark() {
    const t = this._config.theme;
    if (t === "dark" || t === "sombre") return true;
    if (t === "light" || t === "clair") return false;
    if (this._hass?.themes && typeof this._hass.themes.darkMode === "boolean") return this._hass.themes.darkMode;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  _icon(type) {
    return NSC_TYPE_ICONS[String(type).toLowerCase()] || "mdi:lan-connect";
  }

  _render() {
    if (!this._config) return;
    const c = this._config;
    const dark = this._isDark();
    const all = this._devices();
    const unknown = all.filter((d) => !d.known).length;

    const types = {};
    all.forEach((d) => (types[d.type] = (types[d.type] || 0) + 1));
    const typeNames = Object.keys(types).filter((t) => t !== "Inconnu").sort((a, b) => a.localeCompare(b, "fr"));

    const q = this._search.trim().toLowerCase();
    let list = all.filter((d) => {
      if (this._filter === "inconnus" && d.known) return false;
      if (this._filter !== "tous" && this._filter !== "inconnus" && d.type !== this._filter) return false;
      if (!q) return true;
      return [d.name, d.ip, d.mac, d.vendor, d.hostname, d.type].some((v) => String(v).toLowerCase().includes(q));
    });

    const lastScan = c.last_scan_entity ? this._hass?.states[c.last_scan_entity]?.state : null;
    const hasButton = c.scan_button && this._hass?.states[c.scan_button];

    const rowHtml = (d) => {
      const open = this._open === d.mac;
      return `
        <div class="row ${d.known ? "" : "unk"} ${open ? "open" : ""}" data-mac="${nscEsc(d.mac)}">
          <div class="ico"><ha-icon icon="${d.known ? this._icon(d.type) : NSC_TYPE_ICONS.inconnu}"></ha-icon></div>
          <div class="main">
            <div class="name"><span class="nt">${nscEsc(d.name)}</span>${d.known ? "" : '<span class="tag">Inconnu</span>'}</div>
            <div class="sub">${
              [c.show_vendor && d.vendor ? nscEsc(d.vendor) : "", c.show_mac ? `<span class="mono">${nscEsc(d.mac)}</span>` : ""]
                .filter(Boolean).join(" · ") || nscEsc(d.type)
            }</div>
          </div>
          <div class="ip mono">${nscEsc(d.ip)}</div>
        </div>
        ${open ? `
        <div class="details">
          <div><span>Adresse IP</span><b class="mono">${nscEsc(d.ip)}</b></div>
          <div><span>Adresse MAC</span><b class="mono">${nscEsc(d.mac)}</b></div>
          <div><span>Nom d'hôte</span><b>${nscEsc(d.hostname || "—")}</b></div>
          <div><span>Fabricant</span><b>${nscEsc(d.vendor || "—")}</b></div>
          <div><span>Type</span><b>${nscEsc(d.type)}</b></div>
          <div class="actions">
            <a class="btn" href="http://${nscEsc(d.ip)}" target="_blank" rel="noopener"><ha-icon icon="mdi:open-in-new"></ha-icon>Ouvrir</a>
            <button class="btn copy" data-copy="${nscEsc(d.ip)}"><ha-icon icon="mdi:content-copy"></ha-icon>Copier l'IP</button>
          </div>
        </div>` : ""}`;
    };

    let body;
    if (!list.length) {
      body = `<div class="empty">Aucun appareil ne correspond.</div>`;
    } else if (c.group_by_type && this._filter === "tous" && !q) {
      const groups = {};
      list.forEach((d) => (groups[d.type] = groups[d.type] || []).push(d));
      const order = Object.keys(groups).sort((a, b) =>
        a === "Inconnu" ? -1 : b === "Inconnu" ? 1 : a.localeCompare(b, "fr"));
      body = order.map((t) => `
        <div class="group"><ha-icon icon="${t === "Inconnu" ? NSC_TYPE_ICONS.inconnu : this._icon(t)}"></ha-icon>${nscEsc(t)}<span>${groups[t].length}</span></div>
        ${groups[t].map(rowHtml).join("")}`).join("");
    } else {
      body = list.map(rowHtml).join("");
    }

    const chip = (key, label, n, cls = "") =>
      `<button class="chip ${cls} ${this._filter === key ? "on" : ""}" data-filter="${nscEsc(key)}">${nscEsc(label)}<span>${n}</span></button>`;

    const keepFocus = this.shadowRoot.activeElement?.classList?.contains("search");
    const caret = keepFocus ? this.shadowRoot.activeElement.selectionStart : null;

    this.shadowRoot.innerHTML = `
      <style>${this._css()}</style>
      <ha-card class="${dark ? "dark" : "light"}" style="${gvStyle(c, dark)}">
          <div class="head">
            <div class="hico"><ha-icon icon="mdi:lan"></ha-icon></div>
            <div class="htxt">
              <div class="title">${nscEsc(c.title || "Réseau")}</div>
              <div class="meta">Dernier scan ${nscEsc(nscTimeAgo(lastScan))}</div>
            </div>
            ${hasButton ? `<button class="scan" title="Lancer un scan"><ha-icon icon="mdi:radar"></ha-icon></button>` : ""}
          </div>

          <div class="stats">
            <div class="stat"><b>${all.length}</b><span>appareils</span></div>
            <div class="stat n"><b>${all.length - unknown}</b><span>identifiés</span></div>
            <div class="stat ${unknown ? "warn" : ""}"><b>${unknown}</b><span>inconnu${unknown > 1 ? "s" : ""}</span></div>
          </div>

          <div class="searchbox">
            <ha-icon icon="mdi:magnify"></ha-icon>
            <input class="search" type="search" placeholder="Nom, IP, MAC, fabricant…" value="${nscEsc(this._search)}">
          </div>

          <div class="chips">
            ${chip("tous", "Tous", all.length)}
            ${unknown ? chip("inconnus", "Inconnus", unknown, "warnchip") : ""}
            ${typeNames.map((t) => chip(t, t, types[t])).join("")}
          </div>

          <div class="list">${body}</div>
      </ha-card>`;

    const root = this.shadowRoot;
    const input = root.querySelector(".search");
    input.addEventListener("input", (e) => {
      this._search = e.target.value;
      this._render();
    });
    if (keepFocus) {
      input.focus();
      try { input.setSelectionRange(caret, caret); } catch (e) { /* ignore */ }
    }
    root.querySelectorAll(".chip").forEach((b) =>
      b.addEventListener("click", () => {
        this._filter = b.dataset.filter;
        this._render();
      }));
    root.querySelectorAll(".row").forEach((r) =>
      r.addEventListener("click", () => {
        this._open = this._open === r.dataset.mac ? null : r.dataset.mac;
        this._render();
      }));
    root.querySelectorAll(".copy").forEach((b) =>
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        try { navigator.clipboard.writeText(b.dataset.copy); } catch (err) { /* ignore */ }
        b.lastChild.textContent = "Copiée !";
      }));
    const scan = root.querySelector(".scan");
    if (scan) scan.addEventListener("click", () => {
      scan.classList.add("spin");
      this._hass.callService("button", "press", { entity_id: c.scan_button });
      setTimeout(() => scan.classList.remove("spin"), 4000);
    });
  }

  _css() {
    return `
      :host { display:block; }
      ha-card.dark { --tx:#f4f6fb; --mu:#a9afc0; --bg:var(--g-bg-x,linear-gradient(160deg,#1b1e32 0%,#1f1b2c 55%,#1c1620 100%)); --bd:rgba(255,255,255,.14); --sh:0 .6em 2em rgba(0,0,0,.35); --gl:rgba(255,255,255,.07); --glb:rgba(255,255,255,.13); --fi:rgba(255,255,255,.1); --fib:rgba(255,255,255,.18); --wa:#ff7a76; }
      ha-card.light { --tx:#1c2030; --mu:#5d6477; --bg:var(--g-bg-x,linear-gradient(160deg,#f8f9fd 0%,#eef1f8 55%,#f8f8fa 100%)); --bd:rgba(20,24,40,.12); --sh:0 .4em 1.4em rgba(20,24,40,.12); --gl:rgba(255,255,255,.7); --glb:rgba(20,24,40,.1); --fi:rgba(20,24,40,.06); --fib:rgba(20,24,40,.14); --wa:#d64541; }
      ha-card { --ac:var(--acc-ui-x,#e8902c); --acs:color-mix(in srgb,var(--ac) 16%,transparent); --was:color-mix(in srgb,var(--wa) 16%,transparent); display:flex; flex-direction:column; gap:12px; padding:16px; color:var(--tx); border-radius:24px; border:1px solid var(--bd); background:var(--bg); box-shadow:var(--sh); }
      .mono { font-family:ui-monospace,"SF Mono",Menlo,Consolas,monospace; font-variant-numeric:tabular-nums; }
      .head { display:flex; align-items:center; gap:12px; }
      .hico { width:42px; height:42px; border-radius:14px; display:grid; place-items:center; background:var(--acs); color:var(--ac); }
      .htxt { flex:1; min-width:0; }
      .title { font-size:1.1em; font-weight:650; }
      .meta { color:var(--mu); font-size:.8em; font-weight:600; margin-top:2px; }
      .scan { width:38px; height:38px; border-radius:50%; border:1px solid var(--fib); background:var(--fi); color:var(--tx); cursor:pointer; display:grid; place-items:center; --mdc-icon-size:20px; }
      .scan.spin ha-icon { animation:nscspin 1s linear infinite; color:var(--ac); }
      @keyframes nscspin { to { transform:rotate(360deg); } }

      .stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; }
      .stat { padding:.45em .6em; border-radius:.9em; background:var(--gl); border:1px solid var(--glb); font-size:.74em; color:var(--mu); }
      .stat b { display:block; font-size:1.55em; color:var(--tx); }
      .stat.n b { color:var(--ac); }
      .stat.warn b { color:var(--wa); }

      .searchbox { display:flex; align-items:center; gap:8px; padding:0 12px; height:40px; border-radius:2em; background:var(--fi); border:1px solid var(--fib); color:var(--mu); --mdc-icon-size:20px; }
      .searchbox input { flex:1; min-width:0; border:none; outline:none; background:none; color:var(--tx); font:inherit; font-size:16px; }
      .searchbox input::placeholder { color:var(--mu); }

      .chips { display:flex; gap:6px; overflow-x:auto; margin-top:-4px; padding-bottom:2px; scrollbar-width:none; }
      .chips::-webkit-scrollbar { display:none; }
      .chip { flex:none; display:flex; align-items:center; gap:6px; font:inherit; font-size:.8em; font-weight:650; border:1px solid var(--fib); background:var(--fi); color:var(--tx); border-radius:2em; padding:.4em .9em; cursor:pointer; }
      .chip span { font-size:.9em; font-weight:500; color:var(--mu); }
      .chip.on { background:var(--ac); border-color:var(--ac); color:#fff; }
      .chip.on span { color:rgba(255,255,255,.85); }
      .chip.warnchip:not(.on) { color:var(--wa); }
      .chip.warnchip.on { background:var(--wa); border-color:var(--wa); }

      .list { max-height:${this._config.max_height || 520}px; overflow-y:auto; margin:0 -4px; padding:0 4px; }
      .group { display:flex; align-items:center; gap:6px; font-size:.75em; font-weight:650; text-transform:uppercase; letter-spacing:.06em; color:var(--mu); margin:12px 4px 6px; --mdc-icon-size:16px; }
      .group:first-child { margin-top:2px; }
      .group span { margin-left:auto; font-weight:500; }
      .row { display:flex; align-items:center; gap:11px; padding:8px 10px; border-radius:14px; cursor:pointer; border:1px solid transparent; transition:background .15s; }
      .row:hover, .row.open { background:var(--gl); border-color:var(--glb); }
      .ico { width:36px; height:36px; flex:none; border-radius:11px; display:grid; place-items:center; background:var(--acs); color:var(--ac); --mdc-icon-size:20px; }
      .row.unk .ico { background:var(--was); color:var(--wa); }
      .main { flex:1; min-width:0; }
      .name { display:flex; align-items:center; gap:6px; font-weight:650; min-width:0; } .nt { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
      .sub { font-size:.75em; color:var(--mu); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:1px; }
      .tag { font-size:.72em; font-weight:650; color:var(--wa); background:var(--was); border-radius:6px; padding:1px 6px; flex:none; }
      .ip { flex:none; font-size:.82em; font-weight:650; color:var(--ac); background:var(--acs); padding:.3em .6em; border-radius:2em; }
      .row.unk .ip { color:var(--wa); background:var(--was); }

      .details { margin:2px 4px 8px 57px; padding:10px 12px; border-radius:.9em; background:var(--gl); border:1px solid var(--glb); font-size:.82em; }
      .details > div { display:flex; justify-content:space-between; gap:12px; padding:3px 0; }
      .details span { color:var(--mu); }
      .details b { font-weight:650; text-align:right; word-break:break-all; }
      .details .actions { justify-content:flex-start; gap:8px; padding-top:8px; }
      .btn { font:inherit; font-size:.95em; font-weight:650; display:inline-flex; align-items:center; gap:.4em; padding:.45em .9em; border-radius:2em; border:1px solid var(--fib); background:var(--fi); color:var(--tx); cursor:pointer; text-decoration:none; --mdc-icon-size:16px; }
      .empty { text-align:center; color:var(--mu); padding:24px 0; font-size:.85em; }
    `;
  }
}

/* ---------- Éditeur visuel ---------- */

const NSC_LABELS = {
  ...GV_LABELS,
  entity: "Capteur Network Scanner",
  last_scan_entity: "Capteur « dernier scan »",
  scan_button: "Bouton « scanner maintenant »",
  title: "Titre",
  theme: "Thème",
  show_vendor: "Afficher le fabricant",
  show_mac: "Afficher l'adresse MAC",
  group_by_type: "Regrouper par type",
  max_height: "Hauteur max de la liste (px)",
};

class NetworkScannerCardEditor extends HTMLElement {
  setConfig(c) { this._config = { ...NetworkScannerCard.getStubConfig(), ...c }; if (!this._form) this._build(); else this._form.data = this._config; }
  set hass(h) { this._hass = h; if (this._form) this._form.hass = h; }
  _build() {
    const el = document.createElement("ha-form");
    el.hass = this._hass; el.data = this._config; el.computeLabel = (s) => NSC_LABELS[s.name] || s.name;
    el.schema = [
      { name: "title", selector: { text: {} } },
      { name: "entity", required: true, selector: { entity: { domain: "sensor" } } },
      { type: "grid", name: "", schema: [
        { name: "last_scan_entity", selector: { entity: { domain: "sensor" } } },
        { name: "scan_button", selector: { entity: { domain: "button" } } }] },
      { type: "grid", name: "", schema: [
        { name: "show_vendor", selector: { boolean: {} } },
        { name: "show_mac", selector: { boolean: {} } },
        { name: "group_by_type", selector: { boolean: {} } }] },
      { name: "max_height", selector: { number: { min: 200, max: 1500, step: 20, mode: "box", unit_of_measurement: "px" } } },
      { name: "theme", selector: { select: { mode: "dropdown", options: [{ value: "auto", label: "Automatique" }, { value: "light", label: "Clair" }, { value: "dark", label: "Sombre" }] } } },
      { type: "expandable", name: "", title: "Nuance de couleur", schema: GV_FIELDS },
    ];
    el.addEventListener("value-changed", (ev) => { ev.stopPropagation(); this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: ev.detail.value }, bubbles: true, composed: true })); });
    this._form = el; this.appendChild(el);
  }
}

if (!customElements.get("network-scanner-card")) {
  customElements.define("network-scanner-card", NetworkScannerCard);
  customElements.define("network-scanner-card-editor", NetworkScannerCardEditor);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: "network-scanner-card", name: "Réseau — Network Scanner (FR)", description: "Liste des appareils du réseau : nom, IP, fabricant, recherche et filtres.", preview: true });
}
console.info(`%c NETWORK-SCANNER %c v${NSC_VERSION} `, "color:#fff;background:#e8902c;font-weight:700;border-radius:3px 0 0 3px;padding:2px 4px", "color:#e8902c;background:#fff;font-weight:700;border-radius:0 3px 3px 0;padding:2px 4px");
}
