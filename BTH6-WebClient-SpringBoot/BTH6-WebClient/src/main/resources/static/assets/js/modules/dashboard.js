import {state,isAdmin} from "../core/state.js";
import {head,btn,metric,errorFor} from "../components/ui.js";
import {orderTable} from "./orders.js";
import {esc,money,number,sum} from "../utils/format.js";

export function dashboardView() {
    const orders = state.orders, reports = state.orderReports, errors = state.errors;
    const recent = [...orders].sort((a,b) => b.id-a.id).slice(0,5);
    if (!isAdmin()) {
        return head("Xin chào, " + state.userName,"Chọn sản phẩm, đặt hàng và theo dõi đơn của bạn.",btn("Mua hàng","products","","primary") + btn("Làm mới","refresh")) +
            errorFor(["products","orders"]) + `<div class="metrics">
            ${metric("Đơn của tôi",errors.orders ? "—" : number(orders.length),"Tất cả đơn hàng","▧")}
            ${metric("Đang chờ",errors.orders ? "—" : number(orders.filter(o => o.status === "pending").length),"Chờ xử lý","◷")}
            ${metric("Đã hoàn tất",errors.orders ? "—" : number(orders.filter(o => o.status === "completed").length),"Hoàn thành","✓")}
            ${metric("Trong giỏ",number([...state.cart.values()].reduce((a,b) => a+b,0)),"Sản phẩm","▤")}</div>
            <section class="panel"><div class="panel-heading"><h2>Đơn hàng gần đây</h2>${btn("Xem tất cả","orders")}</div>${orderTable(recent)}</section>`;
    }
    const latest = [...reports].sort((a,b) => b.id-a.id).slice(0,5);
    const max = Math.max(1,...latest.map(r => Math.max(Number(r.totalRevenue),Number(r.totalCost))));
    function bars() {
        return latest.length ? latest.map(r => `<div class="section-gap"><div class="summary"><span>Đơn #${esc(r.orderId)}</span><b>${money(r.totalRevenue)}</b></div>
            <div style="height:8px;background:#e5ebe7;border-radius:4px"><div style="height:8px;border-radius:4px;background:#32694c;width:${Math.max(0,Math.min(100,100*Number(r.totalRevenue)/max))}%"></div></div>
            <div class="summary"><small>Chi phí</small><small>${money(r.totalCost)}</small></div>
            <div style="height:6px;background:#e5ebe7;border-radius:4px"><div style="height:6px;border-radius:4px;background:#c49b67;width:${Math.max(0,Math.min(100,100*Number(r.totalCost)/max))}%"></div></div></div>`).join("") : "<p class='small'>Chưa có báo cáo.</p>";
    }
    return head("Tổng quan","Theo dõi hoạt động bán hàng và các dịch vụ SOA.",btn("Tạo đơn hàng","products","","primary") + btn("Làm mới","refresh")) +
        errorFor(["products","orders","orderReports","productReports"]) + `<div class="metrics">
        ${metric("Doanh thu",errors.orderReports ? "—" : money(sum(reports,"totalRevenue")),"Từ báo cáo đã lập","₫")}
        ${metric("Lợi nhuận",errors.orderReports ? "—" : money(sum(reports,"totalProfit")),"Sau giá vốn","↗")}
        ${metric("Đơn hoàn tất",errors.orders ? "—" : number(orders.filter(o => o.status === "completed").length),"Đơn completed","✓")}
        ${metric("Tồn kho",errors.products ? "—" : number(sum(state.products,"quantity")),"Sản phẩm hiện có","▤")}</div>
        <div class="dashboard-grid"><section class="panel"><div class="panel-heading"><h2>Đơn hàng gần đây</h2>${btn("Xem tất cả","orders")}</div>${orderTable(recent)}</section>
        <section class="panel"><div class="panel-heading"><h2>Doanh thu và chi phí</h2>${btn("Báo cáo","reports")}</div>${bars()}</section></div>`;
}
