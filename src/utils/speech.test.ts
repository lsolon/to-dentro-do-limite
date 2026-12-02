import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractSpeechSessionTranscript,
  mergeBaseAndSpeechTranscript,
  type SpeechResultListLike,
} from './speech';

test('extractSpeechSessionTranscript remove segmentos duplicados consecutivos e cumulativos do Android', () => {
  const repeatedSameWord: SpeechResultListLike = {
    length: 3,
    0: {isFinal: true, length: 1, 0: {transcript: 'Maria'}},
    1: {isFinal: true, length: 1, 0: {transcript: 'Maria'}},
    2: {isFinal: true, length: 1, 0: {transcript: 'Maria'}},
  };

  assert.deepEqual(extractSpeechSessionTranscript(repeatedSameWord), {
    finalTranscript: 'Maria',
    interimTranscript: '',
  });

  const cumulativeResults: SpeechResultListLike = {
    length: 3,
    0: {isFinal: true, length: 1, 0: {transcript: 'Maria'}},
    1: {isFinal: true, length: 1, 0: {transcript: 'Maria 200'}},
    2: {isFinal: true, length: 1, 0: {transcript: 'Maria 200 50'}},
  };

  assert.deepEqual(extractSpeechSessionTranscript(cumulativeResults), {
    finalTranscript: 'Maria 200 50',
    interimTranscript: '',
  });
});

test('extractSpeechSessionTranscript separa parciais de finais e mergeBaseAndSpeechTranscript preserva texto anterior', () => {
  const mixedResults: SpeechResultListLike = {
    length: 2,
    0: {isFinal: false, length: 1, 0: {transcript: 'Maria'}},
    1: {isFinal: true, length: 1, 0: {transcript: 'Maria 200'}},
  };

  const extracted = extractSpeechSessionTranscript(mixedResults);
  assert.equal(extracted.finalTranscript, 'Maria 200');
  assert.equal(extracted.interimTranscript, 'Maria');

  assert.equal(
    mergeBaseAndSpeechTranscript('Ontem pix', extracted.finalTranscript),
    'Ontem pix Maria 200'
  );
  assert.equal(mergeBaseAndSpeechTranscript('', extracted.finalTranscript), 'Maria 200');
});
