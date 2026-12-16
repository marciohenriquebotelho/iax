import { registrarCaptacao } from "../acoes";

// Formulário HTML puro com Server Action: funciona sem JavaScript no
// aparelho. Geolocalização automática e fotos chegam no Bloco D.
export default function PaginaCaptacao() {
  return (
    <main>
      <h1>Captação</h1>
      <p>Chama registrar_captacao().</p>
      <form action={registrarCaptacao}>
        <label>
          Nome fantasia
          <br />
          <input name="nome_fantasia" required />
        </label>
        <label>
          Telefone (com DDD)
          <br />
          <input name="telefone" type="tel" inputMode="tel" required />
        </label>
        <label>
          Endereço
          <br />
          <input name="endereco" />
        </label>
        <label>
          Documento
          <br />
          <input name="documento" />
        </label>
        <label>
          Latitude
          <br />
          <input name="latitude" inputMode="decimal" />
        </label>
        <label>
          Longitude
          <br />
          <input name="longitude" inputMode="decimal" />
        </label>
        <button type="submit">Registrar captação</button>
      </form>
    </main>
  );
}
