"use client";

import { useState } from "react";
import { send } from "./client";

export function PasswordForm({ setup, change = false, done }: {
  setup?: string; change?: boolean; done: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const mode = change ? "password" : setup ? "setup" : "login";
  const creating = mode !== "login";
  return <form className={change ? "settings" : "studio login"} lang="zh-CN" onSubmit={async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    setBusy(true); setNotice("");
    try {
      await send({ action: mode, setup, password: fields.get("password"),
        confirm: fields.get("confirm"), current: fields.get("current") });
      form.reset();
      setNotice(change ? "密码已修改，其他设备需要重新登录。" : "");
      await done();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "操作未完成，请重试。");
    } finally { setBusy(false); }
  }}>
    {!change && <h1>Studio</h1>}
    <p>{creating ? "至少 6 个字符。建议使用 12 位以上的独立密码，避免连续数字。" : "Skelita Lynn 的私人写作空间"}</p>
    <input name="username" hidden autoComplete="username" value="skelitalynn" readOnly />
    {change && <label>当前密码<input name="current" type="password" autoComplete="current-password" maxLength={128} required /></label>}
    <label>{creating ? "新密码" : "密码"}<input name="password" type="password" minLength={creating ? 6 : 1} maxLength={128}
      autoComplete={creating ? "new-password" : "current-password"} required /></label>
    {creating && <label>再次输入新密码<input name="confirm" type="password" minLength={6} maxLength={128} autoComplete="new-password" required /></label>}
    <button disabled={busy} className="primary">{change ? "保存新密码" : setup ? "设置密码并登录" : "登录"}</button>
    <p role="status">{notice}</p>
  </form>;
}
