import { ThemeToggle } from "@/components/shell/theme-toggle";
import type { DeviceState } from "@/lib/study/device";
import { buildDeck } from "@/lib/study/review";
import { cardItems, type Dashboard } from "@/lib/study/types";
import { DevicePanel } from "./device";
import { LocalPrefsPanel } from "./local-prefs";
import type { SettingsTab } from "./route-state";
import RulesPanel from "./rules";
import { SettingsPanel } from "./settings";

const tabs: [SettingsTab, string][] = [
  ["learning", "Học tập & Giao diện"],
  ["device", "Thiết bị & Dữ liệu"],
];

export default function SettingsHub({ data, device, tab, onTab, refresh }: {
  data: Dashboard;
  device: DeviceState;
  tab: SettingsTab;
  onTab: (tab: SettingsTab) => void;
  refresh: () => void;
}) {
  const { due, fresh, later } = buildDeck(cardItems(data), data.events, data.today, data.timezone, data.rules);
  const cards = [...due, ...fresh, ...later];
  return (
    <>
      <div className="sh-choicebar" role="group" aria-label="Phần cài đặt">
        {tabs.map(([id, name]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => onTab(id)}>{name}</button>
        ))}
      </div>
      {tab === "learning" ? (
        <>
          <div className="sh-heading">
            <h1>Cài đặt</h1>
            <div className="sh-theme">Giao diện <ThemeToggle /></div>
          </div>
          {device.offline ? (
            <p>Đang mất mạng. Cài đặt học và cách tính lịch cần máy chủ nên chỉ đổi được khi có mạng.</p>
          ) : (
            <>
              <SettingsPanel data={data} refresh={refresh} />
              {cards.length > 0 && <RulesPanel data={data} cards={cards} refresh={refresh} />}
            </>
          )}
          <LocalPrefsPanel />
        </>
      ) : (
        <DevicePanel data={data} device={device} refresh={refresh} hideSettings />
      )}
    </>
  );
}
