import Link from "next/link";
import { Cabecalho } from "@/components/ui/cabecalho";

export default function LayoutCampo({ children }: LayoutProps<"/">) {
  return (
    <>
      <Cabecalho papel="motoboy">
        <Link href="/carteira">Carteira</Link> ·{" "}
        <Link href="/captacao">Captação</Link>
      </Cabecalho>
      {children}
    </>
  );
}
