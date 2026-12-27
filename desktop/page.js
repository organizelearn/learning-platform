/* global helper */
const term = document.getElementById("term");
const settings = document.getElementById("settings");
const message = document.getElementById("message");
const server = document.getElementById("status");
const winSettings = document.getElementById("win-settings");
let asked = 0;
let askedAt = 0;
// Asks on opening, on returning after a minute, and when the owner wants. Never on a timer.
async function check() {
  const mine = ++asked;
  askedAt = Date.now();
  server.dataset.kind = "";
  server.textContent = "Đang kết nối máy chủ…";
  const { kind, text } = await helper.status();
  // A slower answer about the previous address must not replace a newer one.
  if (mine !== asked) return;
  server.dataset.kind = kind;
  server.textContent = text;
  // The address is the first thing to check, so it is in view. A full or locked server has the right address.
  if (kind === "setup" || kind === "offline") winSettings.open = true;
}
document.getElementById("check").addEventListener("click", () => void check());
window.addEventListener("focus", () => {
  if (Date.now() - askedAt > 60_000) void check();
});
for (const id of ["study", "library"]) {
  document.getElementById(id).addEventListener("click", async () => {
    message.textContent = "Đang mở…";
    message.textContent = (await helper.study(id)) || "";
    // Signing in or losing the server may have changed the answer.
    askedAt = 0;
  });
}

let address = "";
function show(value) {
  for (const input of settings.elements) {
    if (input.type === "checkbox") input.checked = value[input.name];
    else input.value = value[input.name];
  }
}
document.getElementById("lookup").addEventListener("submit", (e) => {
  e.preventDefault();
  void helper.open(term.value);
});
document.getElementById("paste").addEventListener("click", () => void helper.look());
settings.addEventListener("submit", (e) => e.preventDefault());
settings.addEventListener("change", async () => {
  const value = {};
  for (const input of settings.elements)
    value[input.name] = input.type === "checkbox" ? input.checked : input.value.trim();
  const result = await helper.change(value);
  message.textContent = result.message;
  show(result.settings);
  if (result.settings.address !== address) {
    address = result.settings.address;
    void check();
  }
});
helper.onTerm((text) => {
  term.value = text;
  term.focus();
  message.textContent = text ? "" : "Chưa có chữ nào được sao chép. Bạn có thể gõ hoặc dán vào ô.";
});
void helper.state().then((state) => {
  show(state.settings);
  address = state.settings.address;
  void check();
  message.textContent = state.message;
  term.value = state.term;
});
