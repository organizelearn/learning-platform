// Rules of the Windows helper, apart from Electron so they can be tested with stand-ins.
export const defaults = {
  address: "http://127.0.0.1:3147",
  // Every integration is off until the owner turns that one on.
  lookup: false,
  shortcut: "Control+Alt+L",
  tray: false,
  atLogin: false,
  remind: false,
  remindAt: "20:00",
};

export function cleanSettings(raw) {
  const value = { ...defaults };
  const given = raw && typeof raw === "object" ? raw : {};
  for (const key of ["lookup", "tray", "atLogin", "remind"]) value[key] = given[key] === true;
  if (/^([01]\d|2[0-3]):[0-5]\d$/.test(given.remindAt)) value.remindAt = given.remindAt;
  if (/^(Control|Alt|Shift)(\+(Control|Alt|Shift))*\+([A-Z0-9]|F\d{1,2})$/.test(given.shortcut))
    value.shortcut = given.shortcut;
  const address = cleanAddress(given.address);
  if (address) value.address = address;
  return value;
}
// Plain HTTP is only for a server on this machine.
export function cleanAddress(raw) {
  if (typeof raw !== "string" || !URL.canParse(raw)) return undefined;
  const { protocol, hostname, origin, username, password } = new URL(raw);
  const local = ["127.0.0.1", "localhost"].includes(hostname);
  if (username || password) return undefined;
  return protocol === "https:" || (protocol === "http:" && local) ? origin : undefined;
}
// The first line only, short enough to be a word or a phrase.
export const cleanTerm = (raw) =>
  String(raw ?? "").trim().split(/\r?\n/)[0].replace(/\s+/g, " ").slice(0, 120).trim();
// After "#", so the text is never part of a request. The page reads it on this machine.
export const lookupUrl = (address, term) =>
  `${address}/hoc#tra=${encodeURIComponent(cleanTerm(term))}`;

// What the launcher says about the server. `reply` is the answer of /api/study, or undefined
// when none came. Only known fields are read, and every sentence is written here.
const services = { db: "Cơ sở dữ liệu", files: "Kho tệp" };
export function describeServer(reply, address, online = true) {
  const say = (kind, text) => ({ kind, text });
  if (!reply) {
    if (!online && !/^http:/.test(address))
      return say("offline", "Máy đang mất mạng. Gói đã tải trên máy tin cậy vẫn mở được.");
    return address === defaults.address
      ? say("setup", "Chưa có máy chủ ở địa chỉ mặc định. Nhập địa chỉ Study Hub ở cuối trang.")
      : say("offline", "Không kết nối được máy chủ. Gói đã tải trên máy tin cậy vẫn mở được.");
  }
  const { status, body } = reply;
  if (status === 401) return say("ready", "Máy chủ sẵn sàng. Bạn cần đăng nhập khi vào học.");
  if (status === 503)
    return say("setup", "Máy chủ chạy nhưng chưa đọc được kho học. Kiểm tra cơ sở dữ liệu và cấu hình.");
  if (status !== 200 || typeof body?.demo !== "boolean")
    return say("setup", "Địa chỉ này không trả lời như Study Hub. Kiểm tra lại địa chỉ.");
  if (body.demo) return say("ready", "Đã kết nối bản học thử.");
  if (body.usage?.db?.level === "ok" && body.usage.files?.level === "locked")
    return say("tight", "Đồng bộ học tập hoạt động. Kho tệp đang khóa ghi, chưa thể thêm ảnh.");
  const parts = Object.entries(services).flatMap(([key, name]) => {
    const { level, reading } = body.usage?.[key] ?? {};
    const share = reading?.limit > 0 ? Math.floor((reading.used / reading.limit) * 100) : undefined;
    const used = share >= 80 ? ` đã dùng ${share}% hạn mức` : "";
    if (level === "locked") return [{ locked: true, text: `${name}${used && used + ","} đang khóa ghi.` }];
    return level === "tight" ? [{ text: `${name}${used}, việc phụ đang tạm dừng.` }] : [];
  });
  if (!parts.length) return say("ready", "Đã kết nối và đăng nhập.");
  const locked = parts.some((p) => p.locked);
  return say(
    locked ? "locked" : "tight",
    parts.map((p) => p.text).join(" ") + (locked ? " Mở Cài đặt, phần Thiết bị trong phần học để xem và mở lại." : ""),
  );
}

// `system` is Electron in the app and a stand-in in the tests.
export function createHelper(system, initial) {
  let settings = cleanSettings(initial);
  let registered = "";
  let remindedOn = "";
  // The clipboard is read here and nowhere else, and only because the owner asked.
  const look = async () => {
    system.show(cleanTerm(await system.readClipboard()));
  };
  const lookQuick = async () => {
    const text = cleanTerm(await system.readClipboard());
    if (system.showQuick) system.showQuick(text);
    else system.show(text);
  };
  function applyShortcut(next) {
    if (registered) system.unregister(registered);
    registered = "";
    if (!next.lookup) return true;
    if (!system.register(next.shortcut, () => void lookQuick())) return false;
    registered = next.shortcut;
    return true;
  }
  return {
    get settings() {
      return settings;
    },
    look,
    start() {
      const free = applyShortcut(settings);
      system.setTray(settings.tray);
      return free ? "" : taken(settings.shortcut);
    },
    change(raw) {
      const next = cleanSettings(raw);
      let message = "";
      if (raw?.address !== undefined && !cleanAddress(raw.address)) {
        message = "Địa chỉ cần là https, hoặc http trên chính máy này.";
        next.address = settings.address;
      }
      if (next.lookup !== settings.lookup || next.shortcut !== settings.shortcut) {
        if (!applyShortcut(next)) {
          message = taken(next.shortcut);
          next.lookup = false;
        }
      }
      if (next.tray !== settings.tray) system.setTray(next.tray);
      if (next.atLogin !== settings.atLogin) system.setAtLogin(next.atLogin);
      settings = next;
      system.save(settings);
      return { settings, message };
    },
    open(term) {
      if (cleanTerm(term)) system.openUrl(lookupUrl(settings.address, term));
    },
    // Called every half minute while the helper runs. One reminder a day.
    tick(day, time) {
      if (!settings.remind || time < settings.remindAt || remindedOn === day) return;
      // Opened long after the hour: that day's reminder still comes once.
      remindedOn = day;
      system.notify("Đã tới giờ học bạn chọn.");
    },
    // Without the tray icon nothing may stay behind when the window closes.
    staysOnClose: () => settings.tray,
    stop() {
      if (registered) system.unregister(registered);
      registered = "";
    },
  };
}
const taken = (shortcut) =>
  `Phím ${shortcut} đang được ứng dụng khác dùng. Hãy chọn phím khác hoặc dán vào ô tra.`;
