"use client";

import { useEffect, useState } from "react";
import { SwitchRow } from "@/components/switch-row";

const KEY = "saku-reminder";
const SENT_KEY = "saku-reminder-sent";

/** Settings switch. Turning it on asks the browser for notification permission. */
export function ReminderToggle() {
  const [on, setOn] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    setOn(localStorage.getItem(KEY) === "1");
  }, []);

  async function change(next: boolean) {
    if (next) {
      if (!("Notification" in window)) return setMessage("Browser ini tidak mendukung notifikasi.");
      if ((await Notification.requestPermission()) !== "granted") return setMessage("Izin notifikasi ditolak di browser.");
    }
    localStorage.setItem(KEY, next ? "1" : "0");
    setMessage("");
    setOn(next);
  }

  return (
    <>
      <SwitchRow
        label="Pengingat tagihan"
        description="Notifikasi browser sekali sehari saat ada tagihan yang hampir jatuh tempo."
        checked={on}
        onChange={change}
      />
      {message && (
        <p role="status" className="px-5 pb-4 text-sm text-negative">
          {message}
        </p>
      )}
    </>
  );
}

/** Shows one browser notification per day, if the user turned the reminder on. Renders nothing. */
export function ReminderNotifier({ title, body }: { title: string; body: string }) {
  useEffect(() => {
    if (localStorage.getItem(KEY) !== "1" || !("Notification" in window) || Notification.permission !== "granted") return;
    const today = new Date().toLocaleDateString("en-CA");
    if (localStorage.getItem(SENT_KEY) === today) return;
    localStorage.setItem(SENT_KEY, today);
    new Notification(title, { body });
  }, [title, body]);
  return null;
}
