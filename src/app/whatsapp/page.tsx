import { redirect } from "next/navigation";

/* The WhatsApp flow now lives at the root. Keep this route as a permanent
   alias so older shared links still land in the same place. */
export default function WhatsAppRedirect() {
  redirect("/");
}
