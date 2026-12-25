import {state,isAdmin,signedIn} from "../core/state.js";
import {api} from "../core/api.js";
import {go} from "../core/router.js";
import {afterMutation} from "../core/actions.js";
import {showDialog,closeDialog} from "../components/dialog.js";
import {head,btn,empty,errorFor,metric,table,row,td} from "../components/ui.js";
import {$,esc,money,number,date,sum} from "../utils/format.js";

function reportOrderTable(list) {
    return list.length ? table(["Báo cáo","Đơn hàng",{label:"Doanh thu",num:true},{label:"Chi phí",num:true},{label:"Lợi nhuận",num:true},""],
        list.map(r => row(td("#" + esc(r.id)),td("#" + esc(r.orderId)),td(money(r.totalRevenue),"num"),td(money(r.totalCost),"num"),
        td(money(r.totalProfit),"num"),td(btn("Chi tiết","report-detail",r.id,"secondary compact"),"actions"))))
        : empty("Chưa có báo cáo đơn hàng","Chọn đơn hàng đã hoàn tất để tạo báo cáo.");
}
function reportProductTable(list) {
    return list.length ? table(["Sản phẩm","Báo cáo",{label:"SL bán",num:true},{label:"Tồn lúc lập",num:true},{label:"Doanh thu",num:true},{label:"Chi phí",num:true},{label:"Lợi nhuận",num:true},""],
        list.map(r => row(td(`<b>${esc(r.productName || "SP #" + r.productId)}</b><span class="row-sub">SP-${esc(r.productId)}</span>`),
        td("#" + esc(r.orderReportId)),td(number(r.totalSold),"num"),td(r.stockQuantity == null ? "—" : number(r.stockQuantity),"num"),
        td(money(r.revenue),"num"),td(money(r.cost),"num"),td(money(r.profit),"num"),td(btn("Chi tiết","product-report-detail",r.id,"secondary compact"),"actions"))))
        : empty("Chưa có báo cáo sản phẩm","Báo cáo sản phẩm được tạo cùng báo cáo đơn hàng.");
}
export function reportResults() {
    const q = state.reportSearch.toLowerCase().trim();
    return state.reportTab === "orders" ?
        reportOrderTable(state.orderReports.filter(r => !q || String(r.id).includes(q) || String(r.orderId).includes(q)).sort((a,b) => b.id-a.id)) :
        reportProductTable(state.productReports.filter(r => !q || String(r.productName || "").toLowerCase().includes(q) ||
            String(r.productId).includes(q) || String(r.orderReportId).includes(q)));
}
export function reportsView() {
    if (!isAdmin()) return empty("Không có quyền","Chỉ quản trị viên được truy cập báo cáo.");
    const existing = new Set(state.orderReports.map(r => r.orderId));
    const eligible = state.orders.filter(o => o.status === "completed" && !existing.has(o.id));
    const r = state.orderReports, p = state.productReports, err = state.errors;
    return head("Báo cáo kinh doanh","Doanh thu, chi phí và lợi nhuận từ Reporting Service.",btn("Làm mới","refresh")) +
        errorFor(["orders","orderReports","productReports"]) +
        `<div class="metrics">
        ${metric("Doanh thu",err.orderReports ? "—" : money(sum(r,"totalRevenue")),"Báo cáo đơn hàng","₫")}
        ${metric("Chi phí",err.orderReports ? "—" : money(sum(r,"totalCost")),"Giá vốn ghi nhận","−")}
        ${metric("Lợi nhuận",err.orderReports ? "—" : money(sum(r,"totalProfit")),"Doanh thu − chi phí","↗")}
        ${metric("Số lượng bán",err.productReports ? "—" : number(sum(p,"totalSold")),"Báo cáo sản phẩm","▤")}</div>
        <section class="panel report-card"><div class="panel-heading"><div><h2>Tạo báo cáo đơn hàng</h2>
        <p>Chọn đơn hoàn tất chưa lập báo cáo. Các dòng sản phẩm được tự động tổng hợp.</p></div></div>
        <form id="report-form" class="toolbar"><select id="report-order-id" aria-label="Chọn đơn hàng" required><option value="">Chọn đơn hàng</option>
        ${eligible.map(o => `<option value="${o.id}">#${esc(o.id)} · ${esc(o.customerName)}</option>`).join("")}</select>
        <button class="btn primary" type="submit" ${!eligible.length || err.orders || err.orderReports ? "disabled" : ""}>Tạo báo cáo</button></form></section>
        <section class="panel"><div class="tabs">
        ${["orders","products"].map(v => `<button class="tab ${state.reportTab === v ? "active" : ""}" data-action="report-tab" data-id="${v}">${v === "orders" ? "Theo đơn hàng" : "Theo sản phẩm"}</button>`).join("")}
        </div><div class="toolbar"><input id="report-search" aria-label="Tìm báo cáo" placeholder="Tìm mã báo cáo, đơn hoặc sản phẩm…" value="${esc(state.reportSearch)}"></div>
        <div id="report-results">${reportResults()}</div></section>`;
}
export async function createReport(id) {
    if (!isAdmin() || !id) return;
    await api("/reports/orders","POST",{orderId:id});
    closeDialog();
    if (await afterMutation("Đã tạo báo cáo đơn hàng và các dòng sản phẩm.")) go("reports");
}
export async function openReport(id) {
    if (!isAdmin()) return;
    const epoch = state.epoch;
    const r = await api("/reports/orders/" + id);
    let missing = [];
    try {
        const o = await api("/orders/" + r.orderId);
        const ids = new Set((r.products || []).map(p => p.productId));
        missing = [...new Map((o.items || []).filter(i => !ids.has(i.productId)).map(i => [i.productId,i])).values()];
    } catch { /* A report remains viewable even if the order service is unavailable. */ }
    if (!signedIn() || epoch !== state.epoch) return;
    showDialog("Báo cáo #" + r.id,
        `<div class="detail-meta"><div><small>Đơn hàng</small><b>#${esc(r.orderId)}</b></div><div><small>Ngày lập</small>${esc(date(r.createdAt))}</div>
        <div><small>Doanh thu</small><b>${money(r.totalRevenue)}</b></div><div><small>Chi phí</small>${money(r.totalCost)}</div>
        <div><small>Lợi nhuận</small><b>${money(r.totalProfit)}</b></div></div>
        <h3>Chi tiết báo cáo sản phẩm</h3><div class="section-gap">${reportProductTable(r.products || [])}</div>
        ${missing.length ? `<h3>Bổ sung dòng báo cáo còn thiếu</h3><form id="missing-report-form" data-report="${r.id}" class="toolbar">
            <select id="missing-product-id" required aria-label="Chọn sản phẩm">${missing.map(i => `<option value="${i.productId}">${esc(i.productName)}</option>`).join("")}</select>
            <button class="btn primary" type="submit">Bổ sung báo cáo</button></form>` : ""}
        <div class="actions-row section-gap">${btn("Xóa báo cáo","delete-order-report",r.id,"danger-outline")}</div>`);
}
export async function openProductReport(id) {
    if (!isAdmin()) return;
    const r = await api("/reports/products/" + id);
    const details = [["Sản phẩm",r.productName || "SP #" + r.productId],["Báo cáo đơn","#" + r.orderReportId],["SL đã bán",number(r.totalSold)],
        ["Tồn lúc lập",r.stockQuantity == null ? "—" : number(r.stockQuantity)],["Doanh thu",money(r.revenue)],
        ["Giá vốn",money(r.unitCost)],["Chi phí",money(r.cost)],["Lợi nhuận",money(r.profit)]];
    showDialog("Báo cáo sản phẩm #" + r.id,`<div class="detail-meta">${details.map(([k,v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`).join("")}</div>
        <div class="actions-row">${btn("Xem báo cáo đơn hàng","report-detail",r.orderReportId)}${btn("Xóa dòng báo cáo","delete-product-report",r.id,"danger-outline")}</div>`);
}
export async function supplementReport(form) {
    if (!isAdmin()) return;
    const id = Number(form.dataset.report);
    await api("/reports/products","POST",{orderReportId:id,productId:Number($("missing-product-id").value)});
    if (await afterMutation("Đã bổ sung báo cáo sản phẩm.")) await openReport(id);
}
export async function deleteReport(kind,id) {
    if (!isAdmin() || !confirm("Xóa báo cáo #" + id + "?")) return;
    await api("/reports/" + kind + "/" + id,"DELETE");
    closeDialog();
    await afterMutation("Đã xóa báo cáo.");
}
