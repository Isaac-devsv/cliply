import { redirect } from "next/navigation";

/** Alias: el registro (y la solicitud de beta) vive en /beta. */
export default function RegistroPage() {
  redirect("/beta");
}
