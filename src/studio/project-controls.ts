import { cookies } from "next/headers";
import { controlsName, showControls } from "./auth";

export async function projectControls() {
  const marker = cookies().get(controlsName)?.value;
  // Keep the public catalog available if the account store is unavailable.
  return showControls(marker).catch(() => false);
}
