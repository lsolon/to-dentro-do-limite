export interface SpeechAlternativeLike {
  transcript?: string;
}

export interface SpeechResultLike {
  isFinal?: boolean;
  length: number;
  [index: number]: SpeechAlternativeLike | undefined;
}

export interface SpeechResultListLike {
  length: number;
  [index: number]: SpeechResultLike | undefined;
}

function normalizePhrase(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

/**
 * Extrai a transcrição consolidada de uma sessão do Web Speech API sem triplicar
 * ou duplicar trechos repetidos em múltiplos eventos onresult (comum no Android/Chrome).
 */
export function extractSpeechSessionTranscript(results: SpeechResultListLike | null | undefined): {
  finalTranscript: string;
  interimTranscript: string;
} {
  if (!results || typeof results.length !== 'number' || results.length <= 0) {
    return {finalTranscript: '', interimTranscript: ''};
  }

  const finalSegments: string[] = [];
  const interimSegments: string[] = [];

  for (let i = 0; i < results.length; i += 1) {
    const result = results[i];
    if (!result || result.length <= 0) continue;

    const rawTranscript = result[0]?.transcript ?? '';
    const chunk = normalizePhrase(rawTranscript);
    if (!chunk) continue;

    const target = result.isFinal === false ? interimSegments : finalSegments;
    const last = target[target.length - 1];

    if (!last) {
      target.push(chunk);
      continue;
    }

    const lastLower = last.toLowerCase();
    const chunkLower = chunk.toLowerCase();

    // Ignora segmento idêntico consecutivo (bug de duplicação em algumas builds Android)
    if (chunkLower === lastLower) {
      continue;
    }

    // Se o novo segmento é cumulativo (começa com o anterior), substitui em vez de concatenar
    if (chunkLower.startsWith(`${lastLower} `)) {
      target[target.length - 1] = chunk;
      continue;
    }

    // Se o anterior já contém integralmente o novo no final, ignora
    if (lastLower.endsWith(` ${chunkLower}`)) {
      continue;
    }

    target.push(chunk);
  }

  return {
    finalTranscript: finalSegments.join(' '),
    interimTranscript: interimSegments.join(' '),
  };
}

export function mergeBaseAndSpeechTranscript(baseText: string, sessionTranscript: string): string {
  const base = normalizePhrase(baseText);
  const spoken = normalizePhrase(sessionTranscript);

  if (!base) return spoken;
  if (!spoken) return base;
  return `${base} ${spoken}`;
}
