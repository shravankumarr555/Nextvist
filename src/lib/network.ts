import os from "os";

export function getLanOrigin(port = 3000): string | null {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, "");
  if (configured) {
    return configured;
  }

  const candidates: string[] = [];
  try {
    const nets = os.networkInterfaces();
    for (const ifaceList of Object.values(nets)) {
      if (!ifaceList) continue;
      for (const iface of ifaceList) {
        if (iface.family === "IPv4" && !iface.internal) {
          candidates.push(iface.address);
        }
      }
    }
  } catch {
    return null;
  }

  // Prefer common private LAN ranges (192.168.x.x, 10.x.x.x, 172.16-31.x.x)
  const preferred =
    candidates.find((ip) => ip.startsWith("192.168.")) ??
    candidates.find((ip) => ip.startsWith("10.")) ??
    candidates[0];

  return preferred ? `http://${preferred}:${port}` : null;
}
