import os from "os";
import { getRuntimeEnvVar } from "@/lib/supabase/env";
import { PRODUCTION_SITE_URL } from "@/lib/site";

export function getLanOrigin(port = 3000): string | null {
  const configured =
    getRuntimeEnvVar(
      "NEXT_PUBLIC_SITE_URL",
      process.env.NEXT_PUBLIC_SITE_URL
    ) ||
    getRuntimeEnvVar("NEXT_PUBLIC_APP_URL", process.env.NEXT_PUBLIC_APP_URL);

  if (configured) {
    return configured.replace(/\/+$/, "");
  }

  if (process.env.NODE_ENV === "production") {
    return PRODUCTION_SITE_URL;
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
