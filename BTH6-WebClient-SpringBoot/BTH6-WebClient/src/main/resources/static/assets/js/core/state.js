export const state = {
    token: "", userName: "", role: "", epoch: 0, busy: false,
    page: "dashboard", products: [], orders: [], orderReports: [], productReports: [],
    errors: {}, availability: {}, cart: new Map(), localOrders: new Set(),
    search: "", filter: "all", reportSearch: "", reportTab: "orders",
    customer: {name: "", email: ""}
};

export const isAdmin = () => state.role === "ADMIN";
export const signedIn = () => !!state.token;

export function resetSession() {
    Object.assign(state, {
        token: "", userName: "", role: "", epoch: state.epoch + 1, busy: false,
        page: "dashboard", products: [], orders: [], orderReports: [], productReports: [],
        errors: {}, availability: {}, cart: new Map(), localOrders: new Set(),
        search: "", filter: "all", reportSearch: "", reportTab: "orders",
        customer: {name: "", email: ""}
    });
}
