import {state, isAdmin} from "../core/state.js";
import {api} from "../core/api.js";
import {afterMutation} from "../core/actions.js";
import {showDialog, closeDialog} from "../components/dialog.js";
import {btn, head, empty, errorFor, field, statusStock} from "../components/ui.js";
import {$, esc, money} from "../utils/format.js";

export function productsView() {
    return head("Sản phẩm", isAdmin() ? "Quản lý danh mục và tồn kho." : "Chọn sản phẩm và thêm vào giỏ hàng.",
        (isAdmin() ? btn("Thêm sản phẩm","product-new","","primary") : "") +
        btn("Làm mới","refresh") + btn("Xem giỏ hàng","cart","","secondary")) +
        errorFor(["products"]) + `<div class="toolbar">
            <input id="product-search" aria-label="Tìm sản phẩm" placeholder="Tìm theo tên hoặc mã…" value="${esc(state.search)}">
            <select id="stock-filter" aria-label="Lọc tồn kho">
                ${[["all","Tất cả tồn kho"],["available","Còn hàng"],["low","Sắp hết (≤5)"],["out","Hết hàng"]].map(([v,t]) =>
                    `<option value="${v}" ${state.filter === v ? "selected" : ""}>${t}</option>`).join("")}
            </select>
        </div><div id="product-results">${productResults()}</div>`;
}
export function productResults() {
    const query = state.search.toLowerCase();
    const list = state.products.filter(p =>
        (String(p.name).toLowerCase().includes(query) || String(p.id).includes(query)) &&
        (state.filter === "all" || state.filter === "available" && p.quantity > 0 ||
         state.filter === "low" && p.quantity > 0 && p.quantity <= 5 || state.filter === "out" && p.quantity === 0));
    if (!list.length) return empty("Không tìm thấy sản phẩm","Thay đổi từ khóa hoặc kiểm tra Product Service.");
    return `<p class="small">${list.length} sản phẩm</p><div class="catalog-grid">${list.map(p => {
        const full = state.errors.products || (state.cart.get(p.id) || 0) >= p.quantity;
        const initials = String(p.name || "SP").split(/\s+/).slice(0,2).map(w => w[0]).join("").toUpperCase();
        return `<article class="product-card">
            <div class="product-top"><div class="product-icon" aria-hidden="true">${esc(initials)}</div>${statusStock(p)}</div>
            <small>SP-${esc(p.id)}</small><h3>${esc(p.name)}</h3><p class="description">${esc(p.description || "Chưa có mô tả")}</p>
            <div class="price">${money(p.price)}</div>${isAdmin() ? `<p class="small">Giá vốn: ${money(p.costPrice)}</p>` : ""}
            ${btn(full ? "Không thể thêm" : "Thêm vào giỏ","add-cart",p.id,"primary full",full ? "disabled" : "")}
            ${isAdmin() ? `<div class="actions-row section-gap">${btn("Sửa","product-edit",p.id,"secondary compact")}${btn("Xóa","product-delete",p.id,"danger-outline compact")}</div>` : ""}
        </article>`;
    }).join("")}</div>`;
}
export async function openProduct(id) {
    if (!isAdmin()) return;
    const p = id ? await api("/products/" + id) : {};
    showDialog(id ? "Cập nhật sản phẩm" : "Thêm sản phẩm",`<form id="product-form" data-id="${id || ""}">
        ${field("Tên sản phẩm","p-name","text",p.name,"required maxlength='255'")}
        ${field("Mô tả","p-description","text",p.description,"maxlength='255'")}
        ${field("Giá bán","p-price","number",p.price ?? 0,"required min='0' step='0.01' max='99999999.99'")}
        ${field("Giá vốn","p-cost","number",p.costPrice ?? 0,"required min='0' step='0.01' max='99999999.99'")}
        ${field("Tồn kho","p-quantity","number",p.quantity ?? 0,"required min='0' step='1' max='2147483647'")}
        <p class="form-help">Chỉ sửa tồn kho khi nhập hàng hoặc kiểm kê. Đơn hàng tự trừ/hoàn kho.</p>
        <button class="btn primary" type="submit">Lưu sản phẩm</button></form>`);
}
export async function saveProduct(form) {
    if (!isAdmin()) return;
    const id = Number(form.dataset.id);
    const body = {
        name:$("p-name").value.trim(), description:$("p-description").value.trim(),
        price:Number($("p-price").value), costPrice:Number($("p-cost").value),
        quantity:Number($("p-quantity").value)
    };
    await api(id ? "/products/" + id : "/products", id ? "PUT" : "POST", body);
    closeDialog();
    await afterMutation("Đã lưu sản phẩm.");
}
export async function deleteProduct(id) {
    if (!isAdmin() || !confirm("Xóa sản phẩm #" + id + "?")) return;
    await api("/products/" + id,"DELETE");
    state.cart.delete(id);
    await afterMutation("Đã xóa sản phẩm.");
}
