"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/services/auth";

export async function logout() {
  await signOut();
  redirect("/admin/login");
}
