export interface PagamentoProResultado {
  status: 'em_breve';
  mensagem: string;
}

export async function iniciarPagamentoPro(): Promise<PagamentoProResultado> {
  return {
    status: 'em_breve',
    mensagem: 'O pagamento online chega em breve. Fale com a gente pelo WhatsApp',
  };
}
