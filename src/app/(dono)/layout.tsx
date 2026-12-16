import Link from "next/link";
import { Cabecalho } from "@/components/ui/cabecalho";

export default function LayoutDono({ children }: LayoutProps<"/">) {
  return (
    <>
      <Cabecalho papel="dono">
        <Link href="/painel">Painel</Link> ·{" "}
        <Link href="/clientes">Clientes</Link> ·{" "}
        <Link href="/contratos">Contratos</Link> ·{" "}
        <Link href="/solicitacoes">Solicitações</Link>
      </Cabecalho>
      {children}
    </>
  );
}
