import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { deviceLabel } from "./abuse-security";

export const recordDeviceActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ deviceId: z.string().uuid() }))
  .handler(async ({ data, context }) => {
    const { data: result, error } = await context.supabase.rpc("record_device_activity", {
      _device_id: data.deviceId,
      _label: deviceLabel(getRequestHeader("user-agent") ?? ""),
    });
    if (error) throw new Error("Impossible de vérifier les connexions.");
    return { activeDevices: result };
  });