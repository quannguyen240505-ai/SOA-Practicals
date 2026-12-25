import {state, signedIn} from "./state.js";

let onUnauthorized = () => {};
export function setUnauthorizedHandler(handler) {
    onUnauthorized = handler;
}

export async function api(path, method = "GET", body, auth = true) {
    const epoch = state.epoch;
    const headers = {Accept: "application/json"};
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (auth) {
        if (!signedIn()) throw new Error("Vui lòng đăng nhập.");
        headers.Authorization = "Bearer " + state.token;
    }
    let response;
    try {
        response = await fetch("/api" + path, {
            method, headers, cache: "no-store",
            body: body === undefined ? undefined : JSON.stringify(body),
            signal: AbortSignal.timeout(20000)
        });
    } catch {
        throw new Error("Không kết nối được service. Kiểm tra ứng dụng Spring Boot.");
    }
    const text = await response.text();
    if (auth && epoch !== state.epoch) throw new Error("Phiên đăng nhập đã thay đổi.");
    let data;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (!response.ok) {
        if (auth && response.status === 401) {
            onUnauthorized("Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.");
        }
        const detail = typeof data === "string" ? data : data?.message || data?.detail || data?.error;
        throw new Error("HTTP " + response.status + (detail ? " · " + detail : ""));
    }
    return data;
}
