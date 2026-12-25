import {state, signedIn} from "./state.js";
import {visibleRoutes, renderNav, renderServices} from "../components/sidebar.js";
import {closeDialog} from "../components/dialog.js";
import {lock} from "../components/ui.js";
import {$} from "../utils/format.js";

let views = {};
export function initRouter(pageViews) { views = pageViews; }
export function go(page) {
    if (!visibleRoutes().some(r => r.id === page)) page = "dashboard";
    if (location.hash !== "#" + page) location.hash = page;
    else render();
}
export function render() {
    if (!signedIn()) return;
    const page = location.hash.slice(1);
    const next = visibleRoutes().some(r => r.id === page) ? page : "dashboard";
    if (next !== state.page) {
        state.search = ""; state.filter = "all"; state.reportSearch = "";
        closeDialog();
    }
    state.page = next;
    renderNav(); renderServices();
    $("view").innerHTML = views[next]();
    if (state.busy) lock(true);
}
