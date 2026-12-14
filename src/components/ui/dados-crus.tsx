/** Esqueleto: mostra o retorno da chamada como veio do banco. */
export function DadosCrus({
  dados,
  erro,
}: {
  dados: unknown;
  erro?: { message: string } | null;
}) {
  if (erro) return <p role="alert">Erro: {erro.message}</p>;
  return <pre>{JSON.stringify(dados, null, 2)}</pre>;
}
