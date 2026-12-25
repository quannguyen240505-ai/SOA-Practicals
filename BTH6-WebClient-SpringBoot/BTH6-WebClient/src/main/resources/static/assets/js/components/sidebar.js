import {state, isAdmin} from "../core/state.js";
import {services} from "../core/data.js";
import {$, esc} from "../utils/format.js";

const icons = {
    dashboard:'<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    products:'<path d="M3 7l9-4 9 4v10l-9 4-9-4zM3 7l9 4 9-4M12 11v10"/>',
    cart:'<path d="M3 3h2l3 12h11l3-9H6"/><circle cx="9" cy="20" r="1"/><circle cx="19" cy="20" r="1"/>',
    orders:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>',
    reports:'<path d="M4 3v17h17M8 16v-5M13 16V6M18 16V9"/>'
};
const routes = [
    {id:"dashboard",name:"Tổng quan"}, {id:"products",name:"Sản phẩm"},
    {id:"cart",name:"Giỏ hàng"}, {id:"orders",name:"Đơn hàng"},
    {id:"reports",name:"Báo cáo",admin:true}
];
export const visibleRoutes = () => routes.filter(r => !r.admin || isAdmin());
export function renderNav() {
    const count = [...state.cart.values()].reduce((a,b) => a+b,0);
    $("nav").innerHTML = visibleRoutes().map(r =>
        `<a class="nav-link ${state.page === r.id ? "active" : ""}" href="#${r.id}" ${state.page === r.id ? 'aria-current="page"' : ""}>
        <span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icons[r.id]}</svg></span>
        ${esc(r.id === "orders" && !isAdmin() ? "Đơn của tôi" : r.name)}${r.id === "cart" ? `<span class="count">${count}</span>` : ""}</a>`).join("");
    $("cart-count").textContent = count;
    $("cart-shortcut").setAttribute("aria-label","Giỏ hàng, " + count + " sản phẩm");
    $("breadcrumb").textContent = visibleRoutes().find(r => r.id === state.page)?.name || "Tổng quan";
}
export function renderServices() {
    $("service-status").innerHTML = services.filter(s => !s.admin || isAdmin()).map(s => {
        const value = state.availability[s.name];
        return `<div class="service-row"><span><i class="dot ${value === true ? "ok" : value === false ? "fail" : ""}"></i>${esc(s.name)}</span>
        <b>${value === true ? "Online" : value === false ? "Lỗi" : "…"}</b></div>`;
    }).join("");
}
