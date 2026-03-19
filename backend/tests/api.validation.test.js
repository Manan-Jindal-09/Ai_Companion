process.env.NODE_ENV = 'test';
process.env.DATA_PROVIDER = 'mongodb';
process.env.MONGO_URI = 'mongodb://localhost:27017/ai-voice-companion-test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_for_local_tests';

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../server');

describe('API validation and edge cases', () => {
  let token;

  beforeAll(async () => {
    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(process.env.MONGO_URI);
    }

    await mongoose.connection.dropDatabase();

    const email = `validation_${Date.now()}@example.com`;
    const registerResponse = await request(app).post('/api/auth/register').send({
      name: 'Validation User',
      email,
      password: 'ValidPass123!',
    });

    token = registerResponse.body.token;
  });

  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.connection.close();
  });

  test('PUT /api/auth/preferences rejects unsupported preference values', async () => {
    const res = await request(app)
      .put('/api/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({ aiPersonality: 'chaotic' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('PUT /api/auth/preferences rejects empty preference payloads', async () => {
    const res = await request(app)
      .put('/api/auth/preferences')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('No valid preference updates provided.');
  });

  test('POST /api/chat/stream returns 404 for a missing conversation', async () => {
    const res = await request(app)
      .post('/api/chat/stream')
      .set('Authorization', `Bearer ${token}`)
      .send({
        conversationId: '507f1f77bcf86cd799439011',
        content: 'Hello there',
      });

    expect(res.statusCode).toBe(404);
    expect(res.body.error).toBe('Conversation not found.');
  });

  test('POST /api/memory/search rejects empty queries before AI work starts', async () => {
    const res = await request(app)
      .post('/api/memory/search')
      .set('Authorization', `Bearer ${token}`)
      .send({ query: '   ' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('DELETE /api/memory/:id rejects malformed memory ids', async () => {
    const res = await request(app)
      .delete('/api/memory/not-a-real-id')
      .set('Authorization', `Bearer ${token}`);

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });

  test('POST /api/voice/synthesize rejects empty text payloads', async () => {
    const res = await request(app)
      .post('/api/voice/synthesize')
      .set('Authorization', `Bearer ${token}`)
      .send({ text: '   ' });

    expect(res.statusCode).toBe(400);
    expect(res.body.error).toBe('Validation failed');
  });
});
