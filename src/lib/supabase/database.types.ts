export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1";
  };
  public: {
    Tables: {
      clientes: {
        Row: {
          criado_em: string;
          criado_por: string;
          documento: string | null;
          endereco: string | null;
          id: string;
          latitude: number | null;
          longitude: number | null;
          motoboy_id: string | null;
          nome_fantasia: string;
          observacoes_internas: string | null;
          razao_social: string | null;
          status: Database["public"]["Enums"]["status_cliente"];
          telefone: string | null;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          criado_por?: string;
          documento?: string | null;
          endereco?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          motoboy_id?: string | null;
          nome_fantasia: string;
          observacoes_internas?: string | null;
          razao_social?: string | null;
          status?: Database["public"]["Enums"]["status_cliente"];
          telefone?: string | null;
        };
        Update: {
          criado_em?: string;
          criado_por?: string;
          documento?: string | null;
          endereco?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          motoboy_id?: string | null;
          nome_fantasia?: string;
          observacoes_internas?: string | null;
          razao_social?: string | null;
          status?: Database["public"]["Enums"]["status_cliente"];
          telefone?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "clientes_criado_por_fkey";
            columns: ["criado_por"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "clientes_motoboy_id_fkey";
            columns: ["motoboy_id"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
      contratos: {
        Row: {
          cliente_id: string;
          contrato_anterior_id: string | null;
          criado_em: string;
          criado_por: string;
          data_liberacao: string | null;
          dias_entre_parcelas: number | null;
          id: string;
          origem: Database["public"]["Enums"]["origem_contrato"];
          primeiro_vencimento: string | null;
          qtd_parcelas: number;
          regra_calculo: string;
          status: Database["public"]["Enums"]["status_contrato"];
          valor_principal: number | null;
          valor_total: number | null;
        };
        ComputedFields: never;
        Insert: {
          cliente_id: string;
          contrato_anterior_id?: string | null;
          criado_em?: string;
          criado_por?: string;
          data_liberacao?: string | null;
          dias_entre_parcelas?: number | null;
          id?: string;
          origem?: Database["public"]["Enums"]["origem_contrato"];
          primeiro_vencimento?: string | null;
          qtd_parcelas: number;
          regra_calculo: string;
          status?: Database["public"]["Enums"]["status_contrato"];
          valor_principal?: number | null;
          valor_total?: number | null;
        };
        Update: {
          cliente_id?: string;
          contrato_anterior_id?: string | null;
          criado_em?: string;
          criado_por?: string;
          data_liberacao?: string | null;
          dias_entre_parcelas?: number | null;
          id?: string;
          origem?: Database["public"]["Enums"]["origem_contrato"];
          primeiro_vencimento?: string | null;
          qtd_parcelas?: number;
          regra_calculo?: string;
          status?: Database["public"]["Enums"]["status_contrato"];
          valor_principal?: number | null;
          valor_total?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "contratos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contratos_contrato_anterior_id_fkey";
            columns: ["contrato_anterior_id"];
            isOneToOne: false;
            referencedRelation: "contratos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "contratos_criado_por_fkey";
            columns: ["criado_por"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
      fotos: {
        Row: {
          caminho_storage: string;
          capturada_no_aparelho_em: string | null;
          id: string;
          latitude: number | null;
          longitude: number | null;
          recebida_em: string;
          visita_id: string;
        };
        ComputedFields: never;
        Insert: {
          caminho_storage: string;
          capturada_no_aparelho_em?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          recebida_em?: string;
          visita_id: string;
        };
        Update: {
          caminho_storage?: string;
          capturada_no_aparelho_em?: string | null;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          recebida_em?: string;
          visita_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fotos_visita_id_fkey";
            columns: ["visita_id"];
            isOneToOne: false;
            referencedRelation: "visitas";
            referencedColumns: ["id"];
          },
        ];
      };
      lancamentos: {
        Row: {
          contrato_id: string;
          criado_em: string;
          criado_por: string;
          data_competencia: string;
          estorno_de: string | null;
          forma_pagamento: Database["public"]["Enums"]["forma_pagamento"] | null;
          id: string;
          observacao: string | null;
          parcela_id: string | null;
          tipo: Database["public"]["Enums"]["tipo_lancamento"];
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          contrato_id: string;
          criado_em?: string;
          criado_por?: string;
          data_competencia: string;
          estorno_de?: string | null;
          forma_pagamento?: Database["public"]["Enums"]["forma_pagamento"] | null;
          id?: string;
          observacao?: string | null;
          parcela_id?: string | null;
          tipo: Database["public"]["Enums"]["tipo_lancamento"];
          valor: number;
        };
        Update: {
          contrato_id?: string;
          criado_em?: string;
          criado_por?: string;
          data_competencia?: string;
          estorno_de?: string | null;
          forma_pagamento?: Database["public"]["Enums"]["forma_pagamento"] | null;
          id?: string;
          observacao?: string | null;
          parcela_id?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_lancamento"];
          valor?: number;
        };
        Relationships: [
          {
            foreignKeyName: "lancamentos_contrato_id_fkey";
            columns: ["contrato_id"];
            isOneToOne: false;
            referencedRelation: "contratos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_criado_por_fkey";
            columns: ["criado_por"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_estorno_de_fkey";
            columns: ["estorno_de"];
            isOneToOne: true;
            referencedRelation: "lancamentos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_estorno_de_fkey";
            columns: ["estorno_de"];
            isOneToOne: true;
            referencedRelation: "v_lancamentos_efetivos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_parcela_id_fkey";
            columns: ["parcela_id"];
            isOneToOne: false;
            referencedRelation: "parcelas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_parcela_id_fkey";
            columns: ["parcela_id"];
            isOneToOne: false;
            referencedRelation: "v_parcelas_situacao";
            referencedColumns: ["parcela_id"];
          },
        ];
      };
      parcelas: {
        Row: {
          contrato_id: string;
          id: string;
          numero: number;
          valor_juros: number;
          valor_principal: number;
          valor_total: number | null;
          vencimento: string;
        };
        ComputedFields: never;
        Insert: {
          contrato_id: string;
          id?: string;
          numero: number;
          valor_juros: number;
          valor_principal: number;
          valor_total?: never;
          vencimento: string;
        };
        Update: {
          contrato_id?: string;
          id?: string;
          numero?: number;
          valor_juros?: number;
          valor_principal?: number;
          valor_total?: never;
          vencimento?: string;
        };
        Relationships: [
          {
            foreignKeyName: "parcelas_contrato_id_fkey";
            columns: ["contrato_id"];
            isOneToOne: false;
            referencedRelation: "contratos";
            referencedColumns: ["id"];
          },
        ];
      };
      perfis: {
        Row: {
          ativo: boolean;
          criado_em: string;
          id: string;
          nome: string;
          papel: Database["public"]["Enums"]["papel_usuario"];
        };
        ComputedFields: never;
        Insert: {
          ativo?: boolean;
          criado_em?: string;
          id: string;
          nome: string;
          papel: Database["public"]["Enums"]["papel_usuario"];
        };
        Update: {
          ativo?: boolean;
          criado_em?: string;
          id?: string;
          nome?: string;
          papel?: Database["public"]["Enums"]["papel_usuario"];
        };
        Relationships: [];
      };
      solicitacoes: {
        Row: {
          analisada_em: string | null;
          analisada_por: string | null;
          cidade: string;
          consentimento_em: string;
          documento: string;
          email: string | null;
          endereco: string | null;
          id: string;
          motivo: string;
          motivo_detalhe: string | null;
          nome: string;
          nome_comercio: string;
          observacao_dono: string | null;
          ramo: string | null;
          recebida_em: string;
          renda_mensal: number;
          status: Database["public"]["Enums"]["status_solicitacao"];
          telefone: string;
          valor_desejado: number | null;
        };
        ComputedFields: never;
        Insert: {
          analisada_em?: string | null;
          analisada_por?: string | null;
          cidade: string;
          consentimento_em: string;
          documento: string;
          email?: string | null;
          endereco?: string | null;
          id?: string;
          motivo: string;
          motivo_detalhe?: string | null;
          nome: string;
          nome_comercio: string;
          observacao_dono?: string | null;
          ramo?: string | null;
          recebida_em?: string;
          renda_mensal: number;
          status?: Database["public"]["Enums"]["status_solicitacao"];
          telefone: string;
          valor_desejado?: number | null;
        };
        Update: {
          analisada_em?: string | null;
          analisada_por?: string | null;
          cidade?: string;
          consentimento_em?: string;
          documento?: string;
          email?: string | null;
          endereco?: string | null;
          id?: string;
          motivo?: string;
          motivo_detalhe?: string | null;
          nome?: string;
          nome_comercio?: string;
          observacao_dono?: string | null;
          ramo?: string | null;
          recebida_em?: string;
          renda_mensal?: number;
          status?: Database["public"]["Enums"]["status_solicitacao"];
          telefone?: string;
          valor_desejado?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "solicitacoes_analisada_por_fkey";
            columns: ["analisada_por"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
      uso_servicos: {
        Row: {
          criado_em: string;
          custo: number | null;
          id: string;
          referencia: string | null;
          servico: string;
        };
        ComputedFields: never;
        Insert: {
          criado_em?: string;
          custo?: number | null;
          id?: string;
          referencia?: string | null;
          servico: string;
        };
        Update: {
          criado_em?: string;
          custo?: number | null;
          id?: string;
          referencia?: string | null;
          servico?: string;
        };
        Relationships: [];
      };
      visitas: {
        Row: {
          capturada_no_aparelho_em: string | null;
          checklist: Json | null;
          cliente_id: string;
          id: string;
          latitude: number | null;
          longitude: number | null;
          motoboy_id: string;
          registrada_em: string;
          resultado: string | null;
          tipo: Database["public"]["Enums"]["tipo_visita"];
        };
        ComputedFields: never;
        Insert: {
          capturada_no_aparelho_em?: string | null;
          checklist?: Json | null;
          cliente_id: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          motoboy_id?: string;
          registrada_em?: string;
          resultado?: string | null;
          tipo: Database["public"]["Enums"]["tipo_visita"];
        };
        Update: {
          capturada_no_aparelho_em?: string | null;
          checklist?: Json | null;
          cliente_id?: string;
          id?: string;
          latitude?: number | null;
          longitude?: number | null;
          motoboy_id?: string;
          registrada_em?: string;
          resultado?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_visita"];
        };
        Relationships: [
          {
            foreignKeyName: "visitas_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "visitas_motoboy_id_fkey";
            columns: ["motoboy_id"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_contratos_situacao: {
        Row: {
          abatido: number | null;
          cliente_id: string;
          cliente_nome: string;
          contrato_id: string;
          encargos: number | null;
          maior_atraso_dias: number | null;
          parcelas: number | null;
          parcelas_em_atraso: number | null;
          parcelas_pagas: number | null;
          proximo_vencimento: string | null;
          saldo: number | null;
          saldo_em_atraso: number | null;
          status_contrato: Database["public"]["Enums"]["status_contrato"];
          valor_parcelas: number | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "contratos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "parcelas_contrato_id_fkey";
            columns: ["contrato_id"];
            isOneToOne: false;
            referencedRelation: "contratos";
            referencedColumns: ["id"];
          },
        ];
      };
      v_lancamentos_efetivos: {
        Row: {
          contrato_id: string;
          criado_em: string;
          criado_por: string;
          data_competencia: string;
          estorno_de: string | null;
          forma_pagamento: Database["public"]["Enums"]["forma_pagamento"] | null;
          id: string;
          observacao: string | null;
          parcela_id: string | null;
          tipo: Database["public"]["Enums"]["tipo_lancamento"];
          valor: number;
        };
        ComputedFields: never;
        Insert: {
          contrato_id?: string | null;
          criado_em?: string | null;
          criado_por?: string | null;
          data_competencia?: string | null;
          estorno_de?: string | null;
          forma_pagamento?: Database["public"]["Enums"]["forma_pagamento"] | null;
          id?: string | null;
          observacao?: string | null;
          parcela_id?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_lancamento"] | null;
          valor?: number | null;
        };
        Update: {
          contrato_id?: string | null;
          criado_em?: string | null;
          criado_por?: string | null;
          data_competencia?: string | null;
          estorno_de?: string | null;
          forma_pagamento?: Database["public"]["Enums"]["forma_pagamento"] | null;
          id?: string | null;
          observacao?: string | null;
          parcela_id?: string | null;
          tipo?: Database["public"]["Enums"]["tipo_lancamento"] | null;
          valor?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "lancamentos_contrato_id_fkey";
            columns: ["contrato_id"];
            isOneToOne: false;
            referencedRelation: "contratos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_criado_por_fkey";
            columns: ["criado_por"];
            isOneToOne: false;
            referencedRelation: "perfis";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_estorno_de_fkey";
            columns: ["estorno_de"];
            isOneToOne: true;
            referencedRelation: "lancamentos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_estorno_de_fkey";
            columns: ["estorno_de"];
            isOneToOne: true;
            referencedRelation: "v_lancamentos_efetivos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_parcela_id_fkey";
            columns: ["parcela_id"];
            isOneToOne: false;
            referencedRelation: "parcelas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lancamentos_parcela_id_fkey";
            columns: ["parcela_id"];
            isOneToOne: false;
            referencedRelation: "v_parcelas_situacao";
            referencedColumns: ["parcela_id"];
          },
        ];
      };
      v_parcelas_situacao: {
        Row: {
          abatido: number | null;
          cliente_id: string;
          contrato_id: string;
          dias_atraso: number | null;
          encargos: number | null;
          numero: number;
          parcela_id: string;
          saldo: number | null;
          status_contrato: Database["public"]["Enums"]["status_contrato"];
          valor_total: number | null;
          vencimento: string;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "contratos_cliente_id_fkey";
            columns: ["cliente_id"];
            isOneToOne: false;
            referencedRelation: "clientes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "parcelas_contrato_id_fkey";
            columns: ["contrato_id"];
            isOneToOne: false;
            referencedRelation: "contratos";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      analisar_solicitacao: {
        Args: {
          p_id: string;
          p_observacao: string;
          p_status: Database["public"]["Enums"]["status_solicitacao"];
        };
        Returns: undefined;
      };
      calcular_parcelas: {
        Args: {
          p_dias_entre: number;
          p_primeiro_vencimento: string;
          p_principal: number;
          p_qtd: number;
          p_total: number;
        };
        Returns: {
          numero: number;
          valor_juros: number;
          valor_principal: number;
          vencimento: string;
        }[];
      };
      cliente_do_motoboy: { Args: { p_cliente_id: string }; Returns: boolean };
      criar_contrato: {
        Args: {
          p_cliente_id: string;
          p_data_liberacao: string;
          p_dias_entre?: number;
          p_forma: Database["public"]["Enums"]["forma_pagamento"];
          p_primeiro_vencimento?: string;
          p_qtd: number;
          p_valor: number;
          p_valor_total: number;
        };
        Returns: string;
      };
      eh_dono: { Args: Record<PropertyKey, never>; Returns: boolean };
      eh_motoboy: { Args: Record<PropertyKey, never>; Returns: boolean };
      enviar_solicitacao: {
        Args: {
          p_cidade: string;
          p_consentimento: boolean;
          p_documento: string;
          p_email: string;
          p_endereco: string;
          p_motivo: string;
          p_motivo_detalhe: string;
          p_nome: string;
          p_nome_comercio: string;
          p_ramo: string;
          p_renda_mensal: string;
          p_telefone: string;
          p_valor_desejado: string;
        };
        Returns: undefined;
      };
      estornar_lancamento: { Args: { p_lancamento_id: string; p_motivo: string }; Returns: string };
      hoje: { Args: Record<PropertyKey, never>; Returns: string };
      ler_reais: { Args: { p_texto: string }; Returns: number };
      minha_carteira: {
        Args: Record<PropertyKey, never>;
        Returns: {
          cliente_id: string;
          endereco: string;
          latitude: number;
          longitude: number;
          maior_atraso_dias: number;
          nome_fantasia: string;
          parcelas_em_atraso: number;
          telefone: string;
          ultima_visita_em: string;
          valor_a_cobrar: number;
        }[];
      };
      painel_resumo: {
        Args: { p_fim: string; p_inicio: string };
        Returns: {
          parcelas_em_atraso: number;
          recebido_no_periodo: number;
          total_em_atraso: number;
          total_na_rua: number;
        }[];
      };
      registrar_captacao: {
        Args: {
          p_documento: string;
          p_endereco: string;
          p_latitude: number;
          p_longitude: number;
          p_nome_fantasia: string;
          p_telefone: string;
        };
        Returns: string;
      };
      registrar_contrato_em_andamento: {
        Args: { p_cliente_id: string; p_parcelas: Json };
        Returns: string;
      };
      registrar_multa: {
        Args: { p_observacao?: string; p_parcela_id: string; p_valor: number };
        Returns: string;
      };
      registrar_pagamento: {
        Args: {
          p_data: string;
          p_forma: Database["public"]["Enums"]["forma_pagamento"];
          p_observacao?: string;
          p_parcela_id: string;
          p_valor: number;
        };
        Returns: string;
      };
      simular_contrato: {
        Args: {
          p_data_liberacao: string;
          p_dias_entre?: number;
          p_primeiro_vencimento?: string;
          p_qtd: number;
          p_valor: number;
          p_valor_total: number;
        };
        Returns: {
          numero: number;
          valor_juros: number;
          valor_principal: number;
          valor_total: number;
          vencimento: string;
        }[];
      };
      validar_condicoes_contrato: {
        Args: {
          p_data_liberacao: string;
          p_dias_entre: number;
          p_primeiro_vencimento: string;
          p_qtd: number;
          p_valor: number;
          p_valor_total: number;
        };
        Returns: undefined;
      };
    };
    Enums: {
      forma_pagamento: "pix" | "especie" | "transferencia" | "outro";
      origem_contrato: "novo" | "em_andamento";
      papel_usuario: "dono" | "motoboy";
      status_cliente: "prospecto" | "ativo" | "inativo";
      status_contrato: "ativo" | "quitado" | "renegociado" | "cancelado";
      status_solicitacao: "nova" | "em_analise" | "aprovada" | "recusada";
      tipo_lancamento: "liberacao" | "pagamento" | "multa" | "juros_mora" | "desconto" | "estorno";
      tipo_visita: "captacao" | "analise" | "cobranca";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      forma_pagamento: ["pix", "especie", "transferencia", "outro"],
      origem_contrato: ["novo", "em_andamento"],
      papel_usuario: ["dono", "motoboy"],
      status_cliente: ["prospecto", "ativo", "inativo"],
      status_contrato: ["ativo", "quitado", "renegociado", "cancelado"],
      status_solicitacao: ["nova", "em_analise", "aprovada", "recusada"],
      tipo_lancamento: ["liberacao", "pagamento", "multa", "juros_mora", "desconto", "estorno"],
      tipo_visita: ["captacao", "analise", "cobranca"],
    },
  },
} as const;
