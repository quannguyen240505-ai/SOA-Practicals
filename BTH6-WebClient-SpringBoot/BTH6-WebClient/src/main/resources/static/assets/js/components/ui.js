import {$, esc, number, statusText} from "../utils/format.js";
import {state} from "../core/state.js";

let toastTimer;
export function toast(msg, error = false) {
    clearTimeout(toastTimer);
    $("toast").textContent = msg;
    $("toast").className = "visible" + (error ? " error" : "");
    toastTimer = setTimeout(() => $("toast").className = "", 5000);
}
export function message(msg, type = "") {
    const el = $("notice");
    el.hidden = !msg;
    el.className = "message " + type;
    el.textContent = msg || "";
}
export const btn = (label, action, id = "", cls = "secondary", extra = "") =>
    `<button type="button" class="btn ${cls}" data-action="${action}" data-id="${esc(id)}" ${extra}>${esc(label)}</button>`;
export const empty = (title, detail, action = "", label = "") =>
    `<div class="empty"><h3>${esc(title)}</h3><p>${esc(detail)}</p>${action ? btn(label,action,"","primary") : ""}</div>`;
export const head = (title, sub, actions = "") =>
    `<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="actions-row">${actions}</div></div>`;
export const metric = (label,value,help,icon) =>
    `<div class="metric"><div class="metric-label">${esc(label)}<span class="metric-icon" aria-hidden="true">${icon}</span></div>
        <div class="metric-value">${esc(value)}</div><small>${esc(help)}</small></div>`;
export const table = (headers, rows) =>
    `<div class="table-wrap" tabindex="0"><table><thead><tr>${headers.map(h =>
        `<th scope="col" ${h.num ? 'class="num"' : ""}>${esc(h.label || h)}</th>`).join("")}</tr></thead>
        <tbody>${rows.join("")}</tbody></table></div>`;
export const td = (v, cls = "") => `<td class="${cls}">${v}</td>`;
export const row = (...cells) => "<tr>" + cells.join("") + "</tr>";
export const field = (label,id,type="text",value="",attrs="") =>
    `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" name="${id}" type="${type}" value="${esc(value)}" ${attrs}></div>`;
export const badge = s =>
    `<span class="badge ${({pending:"amber",completed:"green",cancelled:"red"}[s] || "blue")}">${esc(statusText[s] || s)}</span>`;
export function statusStock(p) {
    const q = Number(p.quantity);
    return `<span class="badge ${q === 0 ? "red" : q <= 5 ? "amber" : "green"}">${q === 0 ? "Hết hàng" : number(q) + " tồn"}</span>`;
}
export function errorFor(keys) {
    const issues = keys.filter(k => state.errors[k]);
    return issues.length ? `<div class="message error" role="alert">${issues.map(k => esc(k + ": " + state.errors[k])).join("<br>")}</div>` : "";
}
export function lock(on) {
    state.busy = on;
    document.querySelectorAll("#view button,#dialog-content button,#view input,#view select,#dialog-content input,#dialog-content select,#view textarea,#dialog-content textarea").forEach(el => {
        if (on && !el.disabled) { el.disabled = true; el.dataset.locked = "1"; }
        else if (!on && el.dataset.locked) { el.disabled = false; delete el.dataset.locked; }
    });
}
