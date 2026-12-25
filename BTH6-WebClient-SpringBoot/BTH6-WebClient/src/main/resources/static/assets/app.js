import {initAuth} from "./js/modules/auth.js";
import {state,signedIn,isAdmin} from "./js/core/state.js";
import {initRouter,go,render} from "./js/core/router.js";
import {run} from "./js/core/actions.js";
import {refreshData,checkServices} from "./js/core/data.js";
import {visibleRoutes,renderServices} from "./js/components/sidebar.js";
import {closeDialog} from "./js/components/dialog.js";
import {message,toast} from "./js/components/ui.js";
import {$} from "./js/utils/format.js";
import {dashboardView} from "./js/modules/dashboard.js";
import {productsView,productResults,openProduct,saveProduct,deleteProduct} from "./js/modules/products.js";
import {cartView,updateCart,checkout} from "./js/modules/cart.js";
import {ordersView,orderTable,filteredOrders,openOrder,openItem,saveItem,deleteItem,changeStatus,deleteOrder} from "./js/modules/orders.js";
import {reportsView,reportResults,createReport,openReport,openProductReport,supplementReport,deleteReport} from "./js/modules/reports.js";

initRouter({dashboard:dashboardView,products:productsView,cart:cartView,orders:ordersView,reports:reportsView});
initAuth();

$("cart-shortcut").addEventListener("click", () => go("cart"));
$("close-dialog").addEventListener("click",closeDialog);
$("menu-button").addEventListener("click", () => {
    const open = $("sidebar").classList.toggle("open");
    $("menu-button").setAttribute("aria-expanded",String(open));
});
$("nav").addEventListener("click", () => {
    $("sidebar").classList.remove("open");
    $("menu-button").setAttribute("aria-expanded","false");
});
$("refresh-services").addEventListener("click", () => run(async () => {
    await checkServices();
    if (signedIn()) { renderServices(); toast("Đã kiểm tra kết nối."); }
}));
window.addEventListener("hashchange",render);

const actions = {
    refresh: async () => { await refreshData(); await checkServices(); if (signedIn()) render(); },
    "product-new": () => openProduct(0),
    "product-edit": id => openProduct(id),
    "product-delete": id => deleteProduct(id),
    "order-detail": id => openOrder(id),
    "add-item": id => openItem(id),
    "edit-item": (id,orderId) => openItem(orderId,id),
    "delete-item": (id,orderId) => deleteItem(id,orderId),
    "complete-order": id => changeStatus(id,"completed"),
    "cancel-order": id => changeStatus(id,"cancelled"),
    "delete-order": id => deleteOrder(id),
    "create-report": id => createReport(id),
    "report-detail": id => openReport(id),
    "product-report-detail": id => openProductReport(id),
    "delete-order-report": id => deleteReport("orders",id),
    "delete-product-report": id => deleteReport("products",id)
};
document.addEventListener("click", e => {
    const b = e.target.closest("button[data-action]");
    if (!b || b.disabled || state.busy || !signedIn()) return;
    const action = b.dataset.action, id = Number(b.dataset.id);
    message("");
    if (visibleRoutes().some(r => r.id === action)) { closeDialog(); go(action); return; }
    if (action === "add-cart" || action === "cart-plus") { updateCart(id,1); return; }
    if (action === "cart-minus") { updateCart(id,-1); return; }
    if (action === "cart-remove") { state.cart.delete(id); render(); return; }
    if (action === "report-tab" && isAdmin()) {
        state.reportTab = b.dataset.id; state.reportSearch = ""; render(); return;
    }
    if (Object.hasOwn(actions,action)) run(() => actions[action](id,Number(b.dataset.order)));
});
document.addEventListener("input", e => {
    const {id,value} = e.target;
    if (id === "product-search") { state.search = value; $("product-results").innerHTML = productResults(); }
    if (id === "order-search") { state.search = value; $("order-results").innerHTML = orderTable(filteredOrders()); }
    if (id === "report-search") { state.reportSearch = value; $("report-results").innerHTML = reportResults(); }
    if (id === "customer-name") state.customer.name = value;
    if (id === "customer-email") state.customer.email = value;
});
document.addEventListener("change", e => {
    if (["stock-filter","order-filter"].includes(e.target.id)) { state.filter = e.target.value; render(); }
});
const forms = {
    "checkout-form": checkout,
    "product-form": saveProduct,
    "item-form": saveItem,
    "report-form": () => createReport(Number($("report-order-id").value)),
    "missing-report-form": supplementReport
};
document.addEventListener("submit", e => {
    if (!Object.hasOwn(forms,e.target.id)) return;
    e.preventDefault();
    const form = e.target;
    run(() => forms[form.id](form));
});
