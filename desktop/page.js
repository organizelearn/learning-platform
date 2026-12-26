/* global helper */
const term = document.getElementById("term");
const settings = document.getElementById("settings");
const message = document.getElementById("message");
for (const id of ["study", "library"]) {
  document.getElementById(id).addEventListener("click", async () => {
    message.textContent = "Đang kết nối…";
    message.textContent = (await helper.study(id)) || "";
  });
}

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
});
helper.onTerm((text) => {
  term.value = text;
  term.focus();
  message.textContent = text ? "" : "Chưa có chữ nào được sao chép. Bạn có thể gõ hoặc dán vào ô.";
});
void helper.state().then((state) => {
  show(state.settings);
  message.textContent = state.message;
  term.value = state.term;
});
