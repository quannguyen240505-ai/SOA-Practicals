import {$} from "../utils/format.js";
export function showDialog(title, html) {
    $("dialog-title").textContent = title;
    $("dialog-content").innerHTML = html;
    if (!$("dialog").open) $("dialog").showModal();
}
export function closeDialog() {
    if ($("dialog").open) $("dialog").close();
    $("dialog-content").innerHTML = "";
}
