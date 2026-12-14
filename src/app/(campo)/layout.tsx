import Link from "next/link";
import { Cabecalho } from "@/components/ui/cabecalho";
import { RegistrarServiceWorker } from "@/components/ui/registrar-service-worker";

export default function LayoutCampo({ children }: LayoutProps<"/">) {
  return (
    <>
      <Cabecalho papel="motoboy">
        <Link href="/carteira">Carteira</Link> ·{" "}
        <Link href="/captacao">Captação</Link>
      </Cabecalho>
      {children}
      <RegistrarServiceWorker />
    </>
  );
}
