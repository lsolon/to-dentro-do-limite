import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodificarChave,
  extrairChave,
  extrairValorContingenciaQR,
  gerarChaveInterna,
  gerarChaveValida,
  isChaveInterna,
  rotuloEmitente,
  validarChave,
} from './nfe';

const CHAVE_SP_VALIDA = gerarChaveValida({
  cUF: '35',
  aamm: '2611',
  cnpj: '12345678000195',
  modelo: '65',
  serie: '001',
  numero: '000012345',
});

const CHAVE_RJ_VALIDA = gerarChaveValida({
  cUF: '33',
  aamm: '2610',
  cnpj: '98765432000110',
  modelo: '55',
  serie: '002',
  numero: '000098765',
});

test('extrairChave extracts 44 digits from SEFAZ p= URL and direct 44-digit QR', () => {
  const url = `https://www.nfce.fazenda.sp.gov.br/NFCeConsultaPublica/Paginas/ConsultaQRCode.aspx?p=${CHAVE_SP_VALIDA}|2|1|1|ABCDEF123456`;
  assert.equal(extrairChave(url), CHAVE_SP_VALIDA);

  // URL-encoded pipe (%7C)
  const urlEncoded = `https://nfce.fazenda.rj.gov.br/consulta?p=${CHAVE_RJ_VALIDA}%7C2%7C1%7C1%7CXYZ`;
  assert.equal(extrairChave(urlEncoded), CHAVE_RJ_VALIDA);

  // Chave direta de 44 dígitos
  assert.equal(extrairChave(CHAVE_SP_VALIDA), CHAVE_SP_VALIDA);
});

test('extrairChave returns null for QR codes without a 44-digit key', () => {
  assert.equal(extrairChave('https://exemplo.com/produto/123'), null);
  assert.equal(extrairChave('1234567890'), null);
  assert.equal(extrairChave(''), null);
  assert.equal(extrairChave('https://sefaz.sp.gov.br/?p=12345|2|1'), null);
});

test('validarChave validates modulo 11 check digit correctly', () => {
  assert.equal(validarChave(CHAVE_SP_VALIDA), true);
  assert.equal(validarChave(CHAVE_RJ_VALIDA), true);

  // Altera o último dígito (DV) para invalidar
  const ultimo = Number(CHAVE_SP_VALIDA[43]);
  const dvErrado = (ultimo + 1) % 10;
  const chaveInvalida = CHAVE_SP_VALIDA.slice(0, 43) + String(dvErrado);
  assert.equal(validarChave(chaveInvalida), false);

  // Tamanho incorreto ou caracteres não numéricos
  assert.equal(validarChave('123'), false);
  assert.equal(validarChave(CHAVE_SP_VALIDA.slice(0, 43) + 'X'), false);
});

test('decodificarChave parses UF, AAMM, formatted CNPJ, model, series, and number', () => {
  const infoSP = decodificarChave(CHAVE_SP_VALIDA);
  assert.ok(infoSP);
  assert.equal(infoSP.cUF, '35');
  assert.equal(infoSP.uf, 'SP');
  assert.equal(infoSP.aamm, '2611');
  assert.equal(infoSP.cnpjFormatado, '12.345.678/0001-95');
  assert.equal(infoSP.modelo, '65');
  assert.equal(infoSP.modeloLabel, 'NFC-e');
  assert.equal(infoSP.serie, '001');
  assert.equal(infoSP.numero, '000012345');

  const infoRJ = decodificarChave(CHAVE_RJ_VALIDA);
  assert.ok(infoRJ);
  assert.equal(infoRJ.uf, 'RJ');
  assert.equal(infoRJ.modeloLabel, 'NF-e');
  assert.equal(infoRJ.serie, '002');
  assert.equal(infoRJ.numero, '000098765');
});

test('extrairValorContingenciaQR extracts value from offline contingency QR and ignores online QR', () => {
  const qrOnline = `https://www.nfce.fazenda.sp.gov.br/consulta?p=${CHAVE_SP_VALIDA}|2|1|1|HASH`;
  assert.equal(extrairValorContingenciaQR(qrOnline), null);

  const qrContingencia = `https://www.nfce.fazenda.sp.gov.br/consulta?p=${CHAVE_SP_VALIDA}|2|1|15|189.90|616263|1|HASH`;
  assert.equal(extrairValorContingenciaQR(qrContingencia), 189.9);
});

test('extrairChave lê o QR antigo (chNFe=) e a chave no meio do link', () => {
  assert.equal(
    extrairChave(`https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?chNFe=${CHAVE_SP_VALIDA}&nVersao=100&vNF=20.00`),
    CHAVE_SP_VALIDA
  );
  assert.equal(extrairChave(`https://loja.example/nota/${CHAVE_RJ_VALIDA}`), CHAVE_RJ_VALIDA);
  // 44 números que não são chave (dígito errado) e chave de 50 números da NFS-e não valem
  const errada = CHAVE_SP_VALIDA.slice(0, 43) + String((Number(CHAVE_SP_VALIDA[43]) + 1) % 10);
  assert.equal(extrairChave(`https://loja.example/nota/${errada}`), null);
  assert.equal(extrairChave(`https://www.nfse.gov.br/ConsultaPublica/?tpc=1&chave=${'3'.repeat(50)}`), null);
});

test('chave interna tem 44 números, não se repete e nunca se confunde com nota real', () => {
  const a = gerarChaveInterna(new Date(2027, 0, 5));
  const b = gerarChaveInterna(new Date(2027, 0, 5));
  assert.match(a, /^002701\d{38}$/);
  assert.notEqual(a, b);
  assert.equal(validarChave(a), true);
  assert.ok(decodificarChave(a));
  assert.equal(isChaveInterna(a), true);
  assert.equal(isChaveInterna(CHAVE_SP_VALIDA), false);
  assert.equal(rotuloEmitente(a, '00.000.000/0000-00'), 'Nota sem chave');
  assert.equal(rotuloEmitente(CHAVE_SP_VALIDA, 'X', 'Loja'), 'Loja (X)');
});
