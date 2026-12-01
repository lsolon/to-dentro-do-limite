import type {InvoiceDecodedInfo} from '../types';

export const UF_CODE_MAP: Record<string, string> = {
  '11': 'RO',
  '12': 'AC',
  '13': 'AM',
  '14': 'RR',
  '15': 'PA',
  '16': 'AP',
  '17': 'TO',
  '21': 'MA',
  '22': 'PI',
  '23': 'CE',
  '24': 'RN',
  '25': 'PB',
  '26': 'PE',
  '27': 'AL',
  '28': 'SE',
  '29': 'BA',
  '31': 'MG',
  '32': 'ES',
  '33': 'RJ',
  '35': 'SP',
  '41': 'PR',
  '42': 'SC',
  '43': 'RS',
  '50': 'MS',
  '51': 'MT',
  '52': 'GO',
  '53': 'DF',
};

export function extrairChave(conteudoQR: string): string | null {
  if (typeof conteudoQR !== 'string') return null;
  const trimmed = conteudoQR.trim();
  if (!trimmed) return null;

  // Caso 1: QR tem só 44 números (com ou sem espaços)
  const onlyDigitsDirect = trimmed.replace(/\s+/g, '');
  if (/^\d{44}$/.test(onlyDigitsDirect)) {
    return onlyDigitsDirect;
  }

  // Caso 2: URL ou query string contendo parâmetro p=
  // Decodifica %7C caso o leitor devolva encoded
  const normalized = trimmed.replace(/%7C/gi, '|');
  const pMatch = normalized.match(/[?&]p=([^&#]+)/i) || normalized.match(/^p=([^&#]+)/i);
  if (pMatch && pMatch[1]) {
    const beforePipe = pMatch[1].split('|')[0] ?? '';
    const digits = beforePipe.replace(/\D/g, '');
    if (digits.length >= 44) {
      return digits.slice(0, 44);
    }
  }

  // Caso 3: Texto com chave seguida de pipe (ex: 3526...|2|1|...)
  if (normalized.includes('|')) {
    const firstPart = normalized.split('|')[0] ?? '';
    const digits = firstPart.replace(/\D/g, '');
    if (digits.length >= 44) {
      return digits.slice(0, 44);
    }
  }

  return null;
}

export function calcularDigitoVerificador(chave43: string): number {
  if (!/^\d{43}$/.test(chave43)) {
    throw new Error('A base da chave deve conter exatamente 43 dígitos.');
  }

  let soma = 0;
  let peso = 2;
  for (let i = 42; i >= 0; i--) {
    soma += Number(chave43[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }

  const resto = soma % 11;
  return resto === 0 || resto === 1 ? 0 : 11 - resto;
}

export function validarChave(chave: string): boolean {
  if (typeof chave !== 'string' || !/^\d{44}$/.test(chave)) {
    return false;
  }
  const base43 = chave.slice(0, 43);
  const dvInformado = Number(chave[43]);
  const dvCalculado = calcularDigitoVerificador(base43);
  return dvInformado === dvCalculado;
}

export function formatCNPJ(cnpj14: string): string {
  const digits = cnpj14.replace(/\D/g, '').padStart(14, '0').slice(0, 14);
  return `${digits.slice(0, 2)}.${digits.slice(2, 5)}.${digits.slice(5, 8)}/${digits.slice(8, 12)}-${digits.slice(12, 14)}`;
}

export function decodificarChave(chave: string): InvoiceDecodedInfo | null {
  if (typeof chave !== 'string' || !/^\d{44}$/.test(chave)) {
    return null;
  }

  const cUF = chave.slice(0, 2);
  const uf = UF_CODE_MAP[cUF] ?? 'UF';
  const aamm = chave.slice(2, 6);
  const cnpjRaw = chave.slice(6, 20);
  const cnpjFormatado = formatCNPJ(cnpjRaw);
  const modelo = chave.slice(20, 22);
  const modeloLabel =
    modelo === '65' ? 'NFC-e' : modelo === '55' ? 'NF-e' : `Modelo ${modelo}`;
  const serie = chave.slice(22, 25);
  const numero = chave.slice(25, 34);

  return {
    cUF,
    uf,
    aamm,
    cnpjRaw,
    cnpjFormatado,
    modelo,
    modeloLabel,
    serie,
    numero,
  };
}

export function extrairValorContingenciaQR(conteudoQR: string): number | null {
  if (typeof conteudoQR !== 'string') return null;
  const normalized = conteudoQR.trim().replace(/%7C/gi, '|');

  // Formato v1 (chNFe=...&vNF=125.50...)
  const vnfMatch = normalized.match(/[?&]vNF=([0-9]+(?:[.,][0-9]{1,2})?)/i);
  if (vnfMatch && vnfMatch[1]) {
    const val = Number(vnfMatch[1].replace(',', '.'));
    if (Number.isFinite(val) && val > 0) return Math.round(val * 100) / 100;
  }

  // Formato v2 contingência offline: p=chave|versao|tpAmb|dia|vNF|digVal|cIdToken|cHashQRCode
  const pMatch = normalized.match(/[?&]p=([^&#]+)/i) || normalized.match(/^p=([^&#]+)/i);
  const pipePayload = pMatch?.[1] ?? (normalized.includes('|') ? normalized : '');
  if (pipePayload) {
    const parts = pipePayload.split('|');
    // Em contingência v2, parts.length >= 7 e parts[4] traz vNF (ex: "149.90")
    if (parts.length >= 7 && /^\d+(?:[.,]\d{1,2})?$/.test(parts[4] ?? '')) {
      const val = Number(parts[4].replace(',', '.'));
      if (Number.isFinite(val) && val > 0) return Math.round(val * 100) / 100;
    }
  }

  return null;
}

export function gerarChaveValida(params: {
  cUF: string;
  aamm: string;
  cnpj: string;
  modelo: '55' | '65';
  serie: string;
  numero: string;
  tpEmis?: string;
  cNF?: string;
}): string {
  const cUF = params.cUF.padStart(2, '0').slice(0, 2);
  const aamm = params.aamm.padStart(4, '0').slice(0, 4);
  const cnpj = params.cnpj.replace(/\D/g, '').padStart(14, '0').slice(0, 14);
  const modelo = params.modelo;
  const serie = params.serie.padStart(3, '0').slice(0, 3);
  const numero = params.numero.padStart(9, '0').slice(0, 9);
  const tpEmis = (params.tpEmis ?? '1').slice(0, 1);
  const cNF = (params.cNF ?? '12345678').padStart(8, '0').slice(0, 8);

  const base43 = `${cUF}${aamm}${cnpj}${modelo}${serie}${numero}${tpEmis}${cNF}`;
  const dv = calcularDigitoVerificador(base43);
  return `${base43}${dv}`;
}
