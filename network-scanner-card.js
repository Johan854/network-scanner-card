/*
 * Network Scanner Card — carte Lovelace pour l'intégration Network Scanner
 * Style verre, thème clair/sombre automatique, éditeur visuel, textes en français.
 * Auteur : Johan854 — Licence MIT
 */

const NSC_VERSION = "1.0.0";

const NSC_ACCENTS = {
  bleu: 212,
  cyan: 190,
  vert: 150,
  violet: 265,
  rose: 330,
  orange: 28,
};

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
      accent: "bleu",
      theme: "auto",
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
    if (t === "sombre") return true;
    if (t === "clair") return false;
    if (this._hass?.themes && typeof this._hass.themes.darkMode === "boolean") return this._hass.themes.darkMode;
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  }

  _icon(type) {
    return NSC_TYPE_ICONS[String(type).toLowerCase()] || "mdi:lan-connect";
  }

  _render() {
    if (!this._config) return;
    const c = this._config;
    const hue = NSC_ACCENTS[c.accent] ?? NSC_ACCENTS.bleu;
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
            <div class="name">${nscEsc(d.name)}${d.known ? "" : ' <span class="tag">Inconnu</span>'}</div>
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
      <style>${this._css(hue, dark)}</style>
      <ha-card>
        <div class="glass">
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
            <div class="stat"><b>${all.length - unknown}</b><span>identifiés</span></div>
            <div class="stat ${unknown ? "warn" : "ok"}"><b>${unknown}</b><span>inconnu${unknown > 1 ? "s" : ""}</span></div>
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
        </div>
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

  _css(h, dark) {
    const txt = dark ? "#eef1f6" : "#1c2430";
    const sub = dark ? "rgba(238,241,246,.62)" : "rgba(28,36,48,.6)";
    const glass = dark ? "rgba(22,26,34,.55)" : "rgba(255,255,255,.55)";
    const tile = dark ? "rgba(255,255,255,.06)" : "rgba(255,255,255,.6)";
    const border = dark ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.75)";
    const acc = `hsl(${h} 85% ${dark ? 62 : 48}%)`;
    const accSoft = `hsla(${h} 85% 55% / ${dark ? 0.18 : 0.14})`;
    const warn = dark ? "#ffb35c" : "#d9730d";
    const warnSoft = dark ? "rgba(255,179,92,.14)" : "rgba(217,115,13,.1)";
    return `
      :host { display:block; }
      ha-card { background:none; border:none; box-shadow:none; overflow:visible; }
      .glass {
        position:relative; padding:16px; border-radius:22px; color:${txt};
        background:
          radial-gradient(120% 80% at 0% 0%, hsla(${h} 90% 60% / ${dark ? 0.22 : 0.18}), transparent 60%),
          radial-gradient(90% 70% at 100% 100%, hsla(${(h + 40) % 360} 90% 60% / ${dark ? 0.14 : 0.12}), transparent 60%),
          ${glass};
        border:1px solid ${border};
        backdrop-filter:blur(18px) saturate(160%); -webkit-backdrop-filter:blur(18px) saturate(160%);
        box-shadow:0 10px 30px rgba(0,0,0,${dark ? 0.35 : 0.08});
        font-family:var(--paper-font-body1_-_font-family, system-ui, sans-serif);
      }
      .mono { font-family:ui-monospace, "SF Mono", Menlo, Consolas, monospace; font-variant-numeric:tabular-nums; }
      .head { display:flex; align-items:center; gap:12px; }
      .hico { width:44px; height:44px; border-radius:14px; display:grid; place-items:center; background:${accSoft}; color:${acc}; }
      .htxt { flex:1; min-width:0; }
      .title { font-size:18px; font-weight:700; letter-spacing:.2px; }
      .meta { font-size:12.5px; color:${sub}; margin-top:2px; }
      .scan { width:40px; height:40px; border-radius:12px; border:1px solid ${border}; background:${tile}; color:${acc}; cursor:pointer; display:grid; place-items:center; }
      .scan.spin ha-icon { animation:nscspin 1s linear infinite; }
      @keyframes nscspin { to { transform:rotate(360deg); } }

      .stats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; margin:14px 0 12px; }
      .stat { background:${tile}; border:1px solid ${border}; border-radius:14px; padding:9px 6px; text-align:center; }
      .stat b { display:block; font-size:20px; font-weight:700; color:${acc}; }
      .stat span { font-size:11.5px; color:${sub}; }
      .stat.warn b { color:${warn}; }

      .searchbox { display:flex; align-items:center; gap:8px; padding:0 12px; height:40px; border-radius:12px; background:${tile}; border:1px solid ${border}; color:${sub}; }
      .searchbox input { flex:1; min-width:0; border:none; outline:none; background:none; color:${txt}; font-size:14px; }
      .searchbox input::placeholder { color:${sub}; }

      .chips { display:flex; gap:6px; overflow-x:auto; padding:10px 0 4px; scrollbar-width:none; }
      .chips::-webkit-scrollbar { display:none; }
      .chip { flex:none; display:flex; align-items:center; gap:6px; border:1px solid ${border}; background:${tile}; color:${txt}; border-radius:999px; padding:5px 11px; font-size:12.5px; cursor:pointer; }
      .chip span { font-size:11px; color:${sub}; }
      .chip.on { background:${acc}; border-color:${acc}; color:#fff; }
      .chip.on span { color:rgba(255,255,255,.85); }
      .chip.warnchip:not(.on) { color:${warn}; }
      .chip.warnchip.on { background:${warn}; border-color:${warn}; }

      .list { margin-top:8px; max-height:${this._config.max_height || 520}px; overflow-y:auto; padding-right:2px; }
      .group { display:flex; align-items:center; gap:6px; font-size:12px; font-weight:600; text-transform:uppercase; letter-spacing:.6px; color:${sub}; margin:12px 4px 6px; --mdc-icon-size:16px; }
      .group span { margin-left:auto; font-weight:500; }
      .row { display:flex; align-items:center; gap:11px; padding:8px 10px; border-radius:14px; cursor:pointer; transition:background .15s; }
      .row:hover, .row.open { background:${tile}; }
      .ico { width:36px; height:36px; flex:none; border-radius:11px; display:grid; place-items:center; background:${accSoft}; color:${acc}; --mdc-icon-size:20px; }
      .row.unk .ico { background:${warnSoft}; color:${warn}; }
      .main { flex:1; min-width:0; }
      .name { font-size:14px; font-weight:600; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .sub { font-size:12px; color:${sub}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; margin-top:1px; }
      .tag { font-size:10.5px; font-weight:600; color:${warn}; background:${warnSoft}; border-radius:6px; padding:1px 6px; margin-left:4px; vertical-align:1px; }
      .ip { flex:none; font-size:13px; font-weight:600; color:${acc}; background:${accSoft}; padding:4px 8px; border-radius:8px; }
      .row.unk .ip { color:${warn}; background:${warnSoft}; }

      .details { margin:2px 6px 8px 57px; padding:10px 12px; border-radius:12px; background:${tile}; border:1px solid ${border}; font-size:12.5px; }
      .details > div { display:flex; justify-content:space-between; gap:12px; padding:3px 0; }
      .details span { color:${sub}; }
      .details b { font-weight:600; text-align:right; word-break:break-all; }
      .details .actions { justify-content:flex-start; gap:8px; padding-top:8px; }
      .btn { display:inline-flex; align-items:center; gap:5px; font-size:12.5px; font-weight:600; text-decoration:none; color:${acc}; background:${accSoft}; border:none; border-radius:9px; padding:6px 10px; cursor:pointer; --mdc-icon-size:16px; font-family:inherit; }
      .empty { text-align:center; color:${sub}; padding:24px 0; font-size:13px; }
    `;
  }
}

/* ---------- Éditeur visuel ---------- */

class NetworkScannerCardEditor extends HTMLElement {
  setConfig(config) {
    this._config = { ...config };
    this._build();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
  }

  _build() {
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (s) => ({
        entity: "Capteur Network Scanner",
        last_scan_entity: "Capteur « dernier scan »",
        scan_button: "Bouton « scanner maintenant »",
        title: "Titre",
        accent: "Nuance de couleur",
        theme: "Thème",
        show_vendor: "Afficher le fabricant",
        show_mac: "Afficher l'adresse MAC",
        group_by_type: "Regrouper par type",
        max_height: "Hauteur max de la liste (px)",
      }[s.name] || s.name);
      this._form.addEventListener("value-changed", (e) => {
        this._config = e.detail.value;
        this.dispatchEvent(new CustomEvent("config-changed", {
          detail: { config: this._config }, bubbles: true, composed: true,
        }));
      });
      this.appendChild(this._form);
    }
    this._form.schema = [
      { name: "entity", required: true, selector: { entity: { domain: "sensor" } } },
      { name: "last_scan_entity", selector: { entity: { domain: "sensor" } } },
      { name: "scan_button", selector: { entity: { domain: "button" } } },
      { name: "title", selector: { text: {} } },
      {
        type: "grid", name: "", schema: [
          { name: "accent", selector: { select: { mode: "dropdown", options: [
            { value: "bleu", label: "Bleu" }, { value: "cyan", label: "Cyan" },
            { value: "vert", label: "Vert" }, { value: "violet", label: "Violet" },
            { value: "rose", label: "Rose" }, { value: "orange", label: "Orange" },
          ] } } },
          { name: "theme", selector: { select: { mode: "dropdown", options: [
            { value: "auto", label: "Automatique" }, { value: "clair", label: "Clair" }, { value: "sombre", label: "Sombre" },
          ] } } },
        ],
      },
      {
        type: "grid", name: "", schema: [
          { name: "show_vendor", selector: { boolean: {} } },
          { name: "show_mac", selector: { boolean: {} } },
          { name: "group_by_type", selector: { boolean: {} } },
        ],
      },
      { name: "max_height", selector: { number: { min: 200, max: 1500, step: 20, mode: "box", unit_of_measurement: "px" } } },
    ];
    this._form.data = this._config;
    if (this._hass) this._form.hass = this._hass;
  }
}

customElements.define("network-scanner-card", NetworkScannerCard);
customElements.define("network-scanner-card-editor", NetworkScannerCardEditor);

window.customCards = window.customCards || [];
window.customCards.push({
  type: "network-scanner-card",
  name: "Network Scanner Card",
  description: "Liste des appareils du réseau (IP, nom, fabricant) — style verre",
  preview: true,
});

console.info(`%c NETWORK-SCANNER-CARD %c v${NSC_VERSION} `,
  "background:#1e88e5;color:#fff;font-weight:700;border-radius:4px 0 0 4px;padding:2px 4px",
  "background:#263238;color:#fff;border-radius:0 4px 4px 0;padding:2px 4px");
