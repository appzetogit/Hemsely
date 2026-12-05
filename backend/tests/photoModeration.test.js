import { jest } from '@jest/globals';
import fs from 'fs';
import path from 'path';
import express from 'express';
import request from 'supertest';
import sharp from 'sharp';
import { RekognitionClient } from '@aws-sdk/client-rekognition';
import { createLocalUploadMiddleware } from '../utils/localStorageService.js';

// Rekognition answers per image: an image whose first pixel is red is "explicit".
const labelsFor = async (bytes) => {
  const { data } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
  return data[0] > 200 ? [{ Name: 'Exposed Female Genitalia', ParentName: 'Explicit Nudity', Confidence: 98 }]
    : [{ Name: 'Female Swimwear Or Underwear', ParentName: 'Swimwear or Underwear', Confidence: 95 }];
};

const png = (r) => sharp({ create: { width: 8, height: 8, channels: 3, background: { r, g: 0, b: 0 } } }).png().toBuffer();

describe('profile photo moderation', () => {
  let app;
  let saved;

  beforeAll(() => {
    process.env.AWS_ACCESS_KEY_ID = 'test';
    process.env.AWS_SECRET_ACCESS_KEY = 'test';
    app = express();
    app.post('/up', createLocalUploadMiddleware('hemsely/test_moderation', true, 'galleryImages', 5, true), (req, res) => {
      saved = req.files.map((f) => f.path);
      res.json({ ok: true });
    });
  });

  beforeEach(() => {
    saved = null;
    jest.spyOn(RekognitionClient.prototype, 'send').mockImplementation(async (cmd) => ({
      ModerationLabels: await labelsFor(cmd.input.Image.Bytes),
    }));
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => fs.rmSync(path.resolve('public/uploads/hemsely/test_moderation'), { recursive: true, force: true }));

  test('explicit photo is rejected with its index and nothing is saved', async () => {
    const res = await request(app).post('/up')
      .attach('galleryImages', await png(0), { filename: 'a.png', contentType: 'image/png' })
      .attach('galleryImages', await png(255), { filename: 'b.png', contentType: 'image/png' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('EXPLICIT_IMAGE');
    expect(res.body.rejectedIndexes).toEqual([1]);
    expect(saved).toBeNull();
  });

  test('clean photos (swimwear allowed) are saved', async () => {
    const res = await request(app).post('/up')
      .attach('galleryImages', await png(0), { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(saved).toHaveLength(1);
  });
});
