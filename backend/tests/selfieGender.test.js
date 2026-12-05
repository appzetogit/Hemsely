import { jest } from '@jest/globals';
import { RekognitionClient } from '@aws-sdk/client-rekognition';
import { compareFacesWithAWS } from '../services/awsRekognitionService.js';

// Selfie shows one face Rekognition reads as `value`; every photo compare is a 99% match.
const mockRekognition = (value, confidence) =>
  jest.spyOn(RekognitionClient.prototype, 'send').mockImplementation(async (cmd) =>
    cmd.constructor.name === 'DetectFacesCommand'
      ? { FaceDetails: [{ Gender: { Value: value, Confidence: confidence } }] }
      : { FaceMatches: [{ Similarity: 99 }] }
  );

describe('selfie gender check', () => {
  const img = Buffer.from('img');

  beforeAll(() => {
    process.env.AWS_ACCESS_KEY_ID = 'test';
    process.env.AWS_SECRET_ACCESS_KEY = 'test';
  });
  afterEach(() => jest.restoreAllMocks());

  test('confident gender mismatch is rejected so the user can retake', async () => {
    mockRekognition('Male', 99);
    const r = await compareFacesWithAWS([img], img, 'female');
    expect(r.verified).toBe(false);
    expect(r.rejected).toBe(true);
    expect(r.genderMismatch).toBe(true);
    expect(r.detectedGender).toBe('male');
  });

  test('matching gender verifies', async () => {
    mockRekognition('Female', 99);
    expect((await compareFacesWithAWS([img], img, 'female')).verified).toBe(true);
  });

  test('low-confidence guess and unset profile gender do not block', async () => {
    mockRekognition('Male', 60);
    expect((await compareFacesWithAWS([img], img, 'female')).verified).toBe(true);
    expect((await compareFacesWithAWS([img], img, '')).verified).toBe(true);
  });
});
