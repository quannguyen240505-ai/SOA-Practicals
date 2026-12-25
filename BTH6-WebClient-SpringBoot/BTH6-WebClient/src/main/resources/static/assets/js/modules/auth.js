import {state, resetSession} from "../core/state.js";
import {api, setUnauthorizedHandler} from "../core/api.js";
import {checkServices, refreshData} from "../core/data.js";
import {go, render} from "../core/router.js";
import {closeDialog} from "../components/dialog.js";
import {message, toast} from "../components/ui.js";
import {$, apiError} from "../utils/format.js";

const encode = value => btoa(Array.from(new TextEncoder().encode(value), b => String.fromCharCode(b)).join(""));
function loginMessage(msg = "", success = false) {
    const el = $("login-error");
    el.hidden = !msg;
    el.className = "message " + (success ? "success" : "error");
    el.textContent = msg;
}
function toggleRegistration(show) {
    $("login-block").hidden = show;
    $("register-block").hidden = !show;
    $("register-error").hidden = true;
    loginMessage();
    if (!show) $("register-form").reset();
}
async function startSession(account) {
    resetSession();
    Object.assign(state,{token:account.token,userName:account.userName,role:account.role});
    const epoch = state.epoch;
    $("login-screen").hidden = true;
    $("app").hidden = false;
    $("mode-badge").textContent = account.role === "ADMIN" ? "Quản trị viên" : "Khách hàng";
    $("avatar").textContent = account.userName[0].toUpperCase();
    $("avatar").title = account.userName;
    $("view").innerHTML = '<div class="loading">Đang tải dữ liệu…</div>';
    message("");
    await Promise.all([refreshData(),checkServices()]);
    if (epoch !== state.epoch) return;
    go("dashboard");
    render();
}
export function logout(msg = "") {
    resetSession();
    closeDialog();
    $("app").hidden = true;
    $("login-screen").hidden = false;
    $("login-form").reset();
    $("password").type = "password";
    $("show-password").textContent = "Hiện";
    $("view").innerHTML = "";
    $("nav").innerHTML = "";
    $("toast").className = "";
    toggleRegistration(false);
    loginMessage(msg);
    history.replaceState(null,"",location.pathname);
}

export function initAuth() {
    setUnauthorizedHandler(logout);
    $("open-register").addEventListener("click", () => toggleRegistration(true));
    $("back-to-login").addEventListener("click", () => toggleRegistration(false));
    $("logout-btn").addEventListener("click", () => logout());
    $("show-password").addEventListener("click", () => {
        const input = $("password");
        input.type = input.type === "password" ? "text" : "password";
        $("show-password").textContent = input.type === "password" ? "Hiện" : "Ẩn";
    });
    $("login-form").addEventListener("submit", async e => {
        e.preventDefault();
        const button = e.currentTarget.querySelector('button[type="submit"]');
        button.disabled = true;
        loginMessage();
        try {
            const response = await api("/login","POST",{
                userName:$("username").value.trim(), password:encode($("password").value)
            },false);
            if (typeof response?.token !== "string" || typeof response.userName !== "string" ||
                !["ADMIN","CUSTOMER"].includes(response.role)) {
                throw new Error("Auth Service chưa trả JWT và role. Kiểm tra đã cập nhật BTH2 chưa.");
            }
            $("password").value = "";
            await startSession(response);
        } catch (e) { loginMessage(apiError(e)); }
        finally { button.disabled = false; }
    });
    $("register-form").addEventListener("submit", async e => {
        e.preventDefault();
        const button = e.currentTarget.querySelector('button[type="submit"]');
        const error = $("register-error");
        const userName = $("register-username").value.trim();
        const password = $("register-password").value;
        error.hidden = true;
        button.disabled = true;
        try {
            if (password !== $("register-confirm").value) throw new Error("Mật khẩu xác nhận không khớp.");
            if (new TextEncoder().encode(password).length > 72) throw new Error("Mật khẩu quá dài (tối đa 72 byte UTF-8).");
            await api("/register","POST",{userName,password:encode(password)},false);
            toggleRegistration(false);
            $("username").value = userName;
            loginMessage("Đăng ký thành công. Đăng nhập bằng tài khoản mới.",true);
        } catch (e) {
            error.textContent = apiError(e);
            error.hidden = false;
        } finally { button.disabled = false; }
    });
}
