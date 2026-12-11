import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export type PickFolderResult =
  | { readonly ok: true; readonly path: string }
  | { readonly ok: false; readonly cancelled?: boolean; readonly error?: string };

const PICKER_TIMEOUT_MS = 120_000;

function escapePsSingleQuoted(value: string): string {
  return value.replace(/'/g, "''");
}

function escapeAppleScriptString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export async function pickFolder(initialDir?: string): Promise<PickFolderResult> {
  const initial = initialDir && existsSync(initialDir) ? initialDir : undefined;

  if (process.platform === "win32") {
    const selectedPathLine = initial
      ? `$dialog.SelectedPath = '${escapePsSingleQuoted(initial)}'`
      : "";
    const script = [
      "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
      "Add-Type -AssemblyName System.Windows.Forms",
      "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog",
      "$dialog.Description = 'Select Generative UI thread storage directory'",
      "$dialog.ShowNewFolderButton = $true",
      selectedPathLine,
      "$owner = New-Object System.Windows.Forms.Form",
      "$owner.TopMost = $true",
      "$owner.StartPosition = 'CenterScreen'",
      "$result = $dialog.ShowDialog($owner)",
      "$owner.Dispose()",
      "if ($result -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dialog.SelectedPath }",
    ]
      .filter(Boolean)
      .join("; ");

    try {
      const { stdout } = await execFileAsync(
        "powershell.exe",
        ["-NoProfile", "-STA", "-Command", script],
        { windowsHide: true, timeout: PICKER_TIMEOUT_MS },
      );
      const selected = stdout.trim();
      return selected ? { ok: true, path: selected } : { ok: false, cancelled: true };
    } catch (cause) {
      return {
        ok: false,
        error: cause instanceof Error ? cause.message : String(cause),
      };
    }
  }

  if (process.platform === "darwin") {
    const defaultLoc = initial ? ` default location POSIX file "${escapeAppleScriptString(initial)}"` : "";
    const script = `POSIX path of (choose folder with prompt "Select Generative UI thread storage directory"${defaultLoc})`;
    try {
      const { stdout } = await execFileAsync("osascript", ["-e", script], {
        timeout: PICKER_TIMEOUT_MS,
      });
      const selected = stdout.trim().replace(/\/+$/, "") || "/";
      return { ok: true, path: selected };
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : String(cause);
      if (message.includes("-128") || message.toLowerCase().includes("cancel")) {
        return { ok: false, cancelled: true };
      }
      return { ok: false, error: message };
    }
  }

  // Linux fallback via zenity
  try {
    const args = ["--file-selection", "--directory", "--title=Select Generative UI thread storage directory"];
    if (initial) args.push(`--filename=${initial.endsWith("/") ? initial : `${initial}/`}`);
    const { stdout } = await execFileAsync("zenity", args, { timeout: PICKER_TIMEOUT_MS });
    const selected = stdout.trim();
    return selected ? { ok: true, path: selected } : { ok: false, cancelled: true };
  } catch (cause) {
    const code = typeof cause === "object" && cause !== null && "code" in cause ? cause.code : null;
    if (code === 1) return { ok: false, cancelled: true };
    return {
      ok: false,
      error: "Folder picker is unavailable on this host; enter a path manually.",
    };
  }
}
