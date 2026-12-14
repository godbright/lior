"use server";

import { revalidatePath } from "next/cache";
import { syncAll } from "@/lib/sync";

export async function syncNow() {
  await syncAll();
  revalidatePath("/", "layout");
}
