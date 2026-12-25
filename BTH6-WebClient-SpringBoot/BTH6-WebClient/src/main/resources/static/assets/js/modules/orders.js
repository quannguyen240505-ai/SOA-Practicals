import {state, isAdmin} from "../core/state.js";
import {api} from "../core/api.js";
import {afterMutation} from "../core/actions.js";
import {showDialog, closeDialog} from "../components/dialog.js";
import {head, btn, empty, errorFor, badge, metric, table, td, row, field} from "../components/ui.js";
import {$, esc, money, number, date, statusText} from "../utils/format.js";

export function orderTable(list) {
    return list.length ? table(["Mã đơn","Khách hàng","Trạng thái",{label:"Tổng tiền",num:true},""],list.map(o =>
        row(td(`<span class="row-title">#${esc(o.id)}</span><span class="row-sub">${esc(date(o.createdAt))}</span>`),
            td(`<span class="row-title">${esc(o.customerName)}</span><span class="row-sub">${esc(o.customerEmail)}</span>`),
            td(badge(o.status)), td(money(o.totalAmount),"num"),td(btn("Chi tiết","order-detail",o.id,"secondary compact"),"actions"))))
        : empty("Chưa có đơn hàng","Tạo đơn mới từ danh sách sản phẩm.","products","Chọn sản phẩm");
}
export function filteredOrders() {
    const q = state.search.toLowerCase();
    return state.orders.filter(o => (String(o.id).includes(q) || String(o.customerName).toLowerCase().includes(q) ||
        String(o.customerEmail).toLowerCase().includes(q)) && (state.filter === "all" || o.status === state.filter))
        .sort((a,b) => b.id - a.id);
}
export function ordersView() {
    const list = filteredOrders();
    return head(isAdmin() ? "Đơn hàng" : "Đơn của tôi",isAdmin() ? "Quản lý đơn và cập nhật trạng thái." : "Theo dõi và hủy đơn đang chờ xử lý.",
        btn("Tạo đơn mới","products","","primary") + btn("Làm mới","refresh")) + errorFor(["orders"]) +
        `<div class="metrics">${metric("Tất cả",number(state.orders.length),"Đơn hàng","▧")}
        ${Object.entries(statusText).map(([s,t]) => metric(t,number(state.orders.filter(o => o.status === s).length),s,"•")).join("")}</div>
        <section class="panel"><div class="toolbar"><input id="order-search" aria-label="Tìm đơn" placeholder="Tìm mã đơn, tên hoặc email…" value="${esc(state.search)}">
        <select id="order-filter" aria-label="Lọc trạng thái"><option value="all">Tất cả trạng thái</option>
        ${Object.entries(statusText).map(([v,t]) => `<option value="${v}" ${v === state.filter ? "selected" : ""}>${t}</option>`).join("")}</select></div>
        <div id="order-results">${orderTable(list)}</div></section>`;
}
function legacyWarning(o) {
    return isAdmin() && o.legacyOrder !== false && o.status === "pending" ?
        '<div class="message warn">Đơn hàng cũ chưa có thông tin chủ sở hữu. Hãy kiểm tra tồn kho trước khi sửa hoặc hủy.</div>' : "";
}
function confirmLegacy(id) {
    const order = state.orders.find(o => o.id === id);
    return !isAdmin() || order?.legacyOrder === false ||
        confirm("Đã kiểm tra tồn kho của đơn hàng cũ?");
}
export async function openOrder(id) {
    const o = await api("/orders/" + id);
    const pending = o.status === "pending";
    const editable = pending && isAdmin();
    const items = o.items || [];
    const canReport = isAdmin() && o.status === "completed" && !state.errors.orderReports &&
        !state.orderReports.some(r => r.orderId === o.id);
    showDialog("Đơn hàng #" + o.id, legacyWarning(o) +
        `<div class="detail-meta"><div><small>Khách hàng</small><b>${esc(o.customerName)}</b></div>
        <div><small>Email</small>${esc(o.customerEmail)}</div><div><small>Trạng thái</small>${badge(o.status)}</div>
        <div><small>Ngày tạo</small>${esc(date(o.createdAt))}</div></div>
        <h3>Danh sách mặt hàng</h3><div class="section-gap">${items.length ?
        table(["Sản phẩm",{label:"SL",num:true},{label:"Đơn giá",num:true},{label:"Thành tiền",num:true},...(editable ? [""] : [])],
        items.map(i => row(td(`<b>${esc(i.productName)}</b><span class="row-sub">SP-${esc(i.productId)}</span>`),td(number(i.quantity),"num"),
        td(money(i.unitPrice),"num"),td(money(i.totalPrice),"num"),
        ...(editable ? [td(btn("Sửa","edit-item",i.id,"secondary compact",`data-order="${o.id}"`) +
            btn("Xóa","delete-item",i.id,"danger-outline compact",`data-order="${o.id}" ${items.length === 1 ? "disabled" : ""}`),"actions")] : []))))
        : empty("Đơn chưa có mặt hàng","Kiểm tra danh sách mặt hàng trước khi hoàn tất.")}</div>
        <div class="summary total"><span>Tổng tiền</span><span>${money(o.totalAmount)}</span></div>
        <div class="actions-row">
        ${editable ? btn("Thêm mặt hàng","add-item",o.id) + btn("Hoàn tất đơn","complete-order",o.id,"primary",items.length ? "" : "disabled") : ""}
        ${pending ? btn("Hủy đơn","cancel-order",o.id,"danger-outline") : ""}
        ${editable ? btn("Xóa đơn","delete-order",o.id,"danger-outline") : ""}
        ${canReport ? btn("Tạo báo cáo","create-report",o.id,"primary") : ""}
        ${isAdmin() && o.status === "completed" && !canReport ? btn("Xem báo cáo","reports") : ""}</div>
        ${pending ? '<p class="form-help">Hủy hoặc xóa đơn pending sẽ hoàn tồn kho. Quản trị viên xác nhận hoàn tất sau khi thanh toán và vận chuyển giả lập.</p>' : ""}`);
}
export async function openItem(orderId,itemId) {
    if (!isAdmin()) return;
    const order = await api("/orders/" + orderId);
    if (order.status !== "pending") throw new Error("Đơn không còn ở trạng thái pending.");
    const item = (order.items || []).find(x => x.id === itemId);
    if (itemId && !item) throw new Error("Không tìm thấy mặt hàng.");
    const products = await api("/products");
    if (!products.length) throw new Error("Không có sản phẩm.");
    showDialog(item ? "Cập nhật mặt hàng" : "Thêm mặt hàng",legacyWarning(order) +
        `<form id="item-form" data-order="${orderId}" data-item="${item?.id || ""}">
        <div class="field"><label for="item-product">Sản phẩm</label><select id="item-product" required>
        ${products.map(p => `<option value="${p.id}" ${p.id === item?.productId ? "selected" : ""}>${esc(p.name)} · ${number(p.quantity)} tồn · ${money(p.price)}</option>`).join("")}
        </select></div>${field("Số lượng","item-quantity","number",item?.quantity || 1,"required min='1' max='2147483647' step='1'")}
        <p class="form-help">Order Service kiểm tra và điều chỉnh tồn kho theo số lượng thay đổi.</p>
        <div class="actions-row"><button class="btn primary" type="submit">Lưu mặt hàng</button>${btn("Quay lại","order-detail",orderId)}</div></form>`);
}
export async function saveItem(form) {
    if (!isAdmin()) return;
    const orderId = Number(form.dataset.order), itemId = Number(form.dataset.item);
    if (!confirmLegacy(orderId)) return;
    const productId = Number($("item-product").value), quantity = Number($("item-quantity").value);
    await api(itemId ? "/order_items/" + itemId : "/order_items", itemId ? "PUT" : "POST",
        itemId ? {productId,quantity} : {orderId,productId,quantity});
    if (await afterMutation("Đã lưu mặt hàng.")) await openOrder(orderId);
}
export async function deleteItem(id,orderId) {
    if (!isAdmin() || !confirmLegacy(orderId) || !confirm("Xóa mặt hàng và hoàn kho?")) return;
    await api("/order_items/" + id,"DELETE");
    if (await afterMutation("Đã xóa mặt hàng.")) await openOrder(orderId);
}
export async function changeStatus(id,status) {
    if (status === "completed" && !isAdmin()) return;
    if (!confirmLegacy(id) || !confirm(status === "completed" ? "Xác nhận thanh toán và vận chuyển (giả lập)?" : "Hủy đơn và hoàn lại tồn kho?")) return;
    await api("/orders/" + id,"PUT",{status});
    if (await afterMutation(status === "completed" ? "Đơn hàng đã hoàn tất." : "Đã hủy đơn hàng.")) await openOrder(id);
}
export async function deleteOrder(id) {
    if (!isAdmin() || !confirmLegacy(id) || !confirm("Xóa đơn pending và hoàn kho?")) return;
    await api("/orders/" + id,"DELETE");
    closeDialog();
    await afterMutation("Đã xóa đơn hàng.");
}
