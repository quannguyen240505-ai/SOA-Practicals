import {state} from "../core/state.js";
import {api} from "../core/api.js";
import {render, go} from "../core/router.js";
import {afterMutation} from "../core/actions.js";
import {head, btn, empty, errorFor, field, table, row, td, toast} from "../components/ui.js";
import {$, esc, money, number, sum} from "../utils/format.js";

function cartRows() {
    return [...state.cart].map(([id,q]) => ({id,q,p:state.products.find(p => p.id === id)}));
}
export function cartView() {
    const list = cartRows();
    const total = list.reduce((s,{q,p}) => s + q * Number(p?.price || 0),0);
    const invalid = list.some(({p,q}) => !p || q > p.quantity);
    return head("Giỏ hàng","Kiểm tra sản phẩm và thông tin giao hàng.",btn("Tiếp tục mua","products")) +
        errorFor(["products"]) + (list.length ? `<div class="two-col">
        <section class="panel"><h2>Sản phẩm đã chọn</h2>
        ${table(["Sản phẩm",{label:"Đơn giá",num:true},"Số lượng",{label:"Thành tiền",num:true},""],list.map(({id,q,p}) =>
            row(td(`<b>${esc(p?.name || "Sản phẩm #" + id)}</b><span class="row-sub">${p ? number(p.quantity) + " còn tồn" : "Không tìm thấy"}</span>`),
            td(money(p?.price),"num"),
            td(`<div class="qty-control"><button data-action="cart-minus" data-id="${id}" aria-label="Giảm">−</button><span>${q}</span><button data-action="cart-plus" data-id="${id}" aria-label="Tăng" ${!p || q >= p.quantity ? "disabled" : ""}>+</button></div>`),
            td(p ? money(p.price*q) : "—","num"),td(btn("Xóa","cart-remove",id,"danger-outline compact"),"actions"))))}
        ${invalid ? '<div class="message warn">Một số sản phẩm không đủ tồn kho.</div>' : ""}</section>
        <section class="panel"><h2>Thông tin đặt hàng</h2><form id="checkout-form" class="section-gap">
        ${field("Tên khách hàng","customer-name","text",state.customer.name,"required maxlength='255' autocomplete='name'")}
        ${field("Email khách hàng","customer-email","email",state.customer.email,"required maxlength='255' autocomplete='email'")}
        <div class="summary"><span>Số lượng</span><b>${sum(list,"q")}</b></div>
        <div class="summary total"><span>Tổng tạm tính</span><span>${money(total)}</span></div>
        <button class="btn primary full" type="submit" ${invalid || state.errors.products ? "disabled" : ""}>Tạo đơn hàng</button>
        <p class="form-help">Order Service kiểm tra giá và giữ tồn kho. Đơn mới ở trạng thái chờ xử lý.</p>
        </form></section></div>` : empty("Giỏ hàng đang trống","Chọn sản phẩm để bắt đầu mua hàng.","products","Xem sản phẩm"));
}
export function updateCart(id, delta) {
    const p = state.products.find(x => x.id === id);
    const q = (state.cart.get(id) || 0) + delta;
    if (q <= 0) state.cart.delete(id);
    else if (!p || q > p.quantity || state.errors.products) { toast("Không đủ tồn kho hoặc cần làm mới dữ liệu.",true); return; }
    else state.cart.set(id,q);
    render();
    if (delta > 0) toast("Đã thêm vào giỏ hàng.");
}
export async function checkout() {
    const body = {
        customerName:$("customer-name").value.trim(),
        customerEmail:$("customer-email").value.trim(),
        items:[...state.cart].map(([productId,quantity]) => ({productId,quantity}))
    };
    if (!body.customerName || !body.items.length) throw new Error("Thông tin đặt hàng không hợp lệ.");
    const order = await api("/orders","POST",body);
    state.localOrders.add(order.id);
    state.cart.clear();
    state.customer = {name:"",email:""};
    if (await afterMutation("Đã tạo đơn #" + order.id + "; tồn kho đã được backend xử lý.")) go("orders");
}
