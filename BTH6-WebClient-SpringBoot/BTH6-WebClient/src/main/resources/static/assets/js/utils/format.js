export const $ = id => document.getElementById(id);
export const esc = value => String(value ?? "").replace(/[&<>"']/g, c =>
    ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const money = n => n == null || !Number.isFinite(Number(n)) ? "—" :
    new Intl.NumberFormat("vi-VN", {style:"currency",currency:"VND",maximumFractionDigits:2}).format(Number(n));
export const number = n => Number(n ?? 0).toLocaleString("vi-VN");
export const date = d => {
    if (!d) return "\u2014";
    const value = String(d);
    const utc = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(value)
        ? value : value + "Z";
    return new Date(utc).toLocaleString("vi-VN", {
        dateStyle: "short",
        timeStyle: "short",
        timeZone: "Asia/Ho_Chi_Minh"
    });
};
export const sum = (rows, key) => rows.reduce((v, x) => v + Number(x[key] ?? 0), 0);
export const statusText = {pending:"Chờ xử lý", completed:"Hoàn tất", cancelled:"Đã hủy"};
export const apiError = e => e instanceof Error ? e.message : String(e);
