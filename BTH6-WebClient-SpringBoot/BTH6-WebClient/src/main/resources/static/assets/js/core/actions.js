import {state, signedIn} from "./state.js";
import {refreshData} from "./data.js";
import {render} from "./router.js";
import {lock, toast, message} from "../components/ui.js";
import {apiError} from "../utils/format.js";

export async function run(fn) {
    if (!signedIn() || state.busy) return;
    const epoch = state.epoch;
    lock(true);
    try {
        await fn();
    } catch (e) {
        if (epoch === state.epoch) {
            toast(apiError(e), true);
            message(apiError(e) + " — kiểm tra trạng thái dữ liệu trước khi thử lại.", "error");
        }
    } finally {
        if (epoch === state.epoch) lock(false);
    }
}
export async function afterMutation(msg) {
    const epoch = state.epoch;
    await refreshData();
    if (!signedIn() || epoch !== state.epoch) return false;
    render();
    toast(msg);
    message(msg, "success");
    return true;
}
