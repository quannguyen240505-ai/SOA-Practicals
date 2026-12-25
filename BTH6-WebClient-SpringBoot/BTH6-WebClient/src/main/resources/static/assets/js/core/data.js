import {api} from "./api.js";
import {state, isAdmin} from "./state.js";
import {apiError} from "../utils/format.js";

export const services = [
    {name:"Auth",path:"/auth"}, {name:"Product",path:"/products"},
    {name:"Order",path:"/orders"}, {name:"Reporting",path:"/reports/orders",admin:true}
];

export async function refreshData() {
    const epoch = state.epoch;
    const sets = [["products","/products"], ["orders","/orders"]];
    if (isAdmin()) sets.push(["orderReports","/reports/orders"],["productReports","/reports/products"]);
    await Promise.all(sets.map(async ([key, path]) => {
        try {
            const data = await api(path);
            if (epoch !== state.epoch) return;
            if (!Array.isArray(data)) throw new Error("Phản hồi không phải danh sách.");
            state[key] = data;
            delete state.errors[key];
        } catch (e) {
            if (epoch === state.epoch) state.errors[key] = apiError(e);
        }
    }));
}
export async function checkServices() {
    const epoch = state.epoch;
    await Promise.all(services.filter(s => !s.admin || isAdmin()).map(async s => {
        try {
            await api(s.path);
            if (epoch === state.epoch) state.availability[s.name] = true;
        } catch {
            if (epoch === state.epoch) state.availability[s.name] = false;
        }
    }));
}
