const test = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = crypto.randomBytes(32).toString('hex');
process.env.JWT_REFRESH_SECRET = crypto.randomBytes(32).toString('hex');
const app = require('../src/app');
const Student = require('../src/models/Student');
const User = require('../src/models/User');

const studentId = '507f1f77bcf86cd799439011';
const sampleStudent = {
  _id: studentId,
  name: 'Ada Lovelace',
  rollNumber: 'CS-001',
  email: 'ada@example.com',
  marks: [{ subject: 'Mathematics', score: 98 }],
  enrolledAt: new Date('2025-01-01T00:00:00.000Z'),
  isActive: true
};

function accessToken() {
  return jwt.sign({ tokenUse: 'access' }, process.env.JWT_SECRET, { subject: 'test-user' });
}

function authenticatedRequest(method, path) {
  return request(app)[method](path).set('Authorization', `Bearer ${accessToken()}`);
}

test('health endpoint responds without a database connection', async () => {
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { status: 'ok' });
});

test('student endpoints require an access bearer token', async () => {
  const response = await request(app).get('/api/students');
  assert.equal(response.status, 401);
  assert.match(response.body.error, /token is required/i);
});

test('student schema contains only the specified fields and defaults', () => {
  const fields = Object.keys(Student.schema.paths).filter((field) => !['_id', '__v'].includes(field));
  assert.deepEqual(fields, ['name', 'rollNumber', 'email', 'marks', 'enrolledAt', 'isActive']);
  assert.equal(Student.schema.path('name').isRequired, true);
  assert.equal(Student.schema.path('rollNumber').options.unique, true);
  assert.equal(Student.schema.path('email').options.unique, true);

  const student = new Student({ name: 'Ada', email: 'ada@example.com' });
  assert.deepEqual(student.marks, []);
  assert.ok(student.enrolledAt instanceof Date);
  assert.equal(student.isActive, true);
  assert.equal(student.age, undefined);
  assert.equal(student.course, undefined);

  const studentWithoutEmail = new Student({ name: 'Grace' });
  assert.equal(studentWithoutEmail.validateSync(), undefined);
  const invalidEmail = new Student({ name: 'Grace', email: 'not-an-email' }).validateSync();
  assert.ok(invalidEmail.errors.email);
});

test('student list validates pagination and sorting parameters', async () => {
  const response = await authenticatedRequest('get', '/api/students?limit=101&sortBy=course');
  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Request validation failed.');
});

test('all six student CRUD endpoints work and list supports name search and marks sorting', async () => {
  const originals = {
    find: Student.find,
    countDocuments: Student.countDocuments,
    findById: Student.findById,
    create: Student.create,
    findByIdAndUpdate: Student.findByIdAndUpdate,
    findOneAndReplace: Student.findOneAndReplace,
    findByIdAndDelete: Student.findByIdAndDelete
  };
  let observedFilter;
  let observedSort;
  let observedSkip;
  let observedLimit;

  try {
    Student.find = (filter) => {
      observedFilter = filter;
      return {
        sort(sort) {
          observedSort = sort;
          return this;
        },
        skip(skip) {
          observedSkip = skip;
          return this;
        },
        limit(limit) {
          observedLimit = limit;
          return Promise.resolve([sampleStudent]);
        }
      };
    };
    Student.countDocuments = async () => 1;
    Student.findById = async () => sampleStudent;
    Student.create = async (data) => ({ ...data, _id: studentId });
    Student.findByIdAndUpdate = async (id, data) => ({ ...sampleStudent, ...data, _id: id });
    Student.findOneAndReplace = async (filter, replacement) => {
      assert.deepEqual(filter, { _id: studentId });
      assert.deepEqual(Object.keys(replacement).sort(), ['email', 'enrolledAt', 'isActive', 'marks', 'name', 'rollNumber']);
      return { ...replacement, _id: studentId };
    };
    Student.findByIdAndDelete = async () => sampleStudent;

    const listResponse = await authenticatedRequest(
      'get',
      '/api/students?page=2&limit=5&search=Ada&sortBy=marks&sortOrder=asc'
    );
    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.body.data[0].name, sampleStudent.name);
    assert.equal(listResponse.body.pagination.page, 2);
    assert.equal(observedFilter.name.test('Ada Lovelace'), true);
    assert.deepEqual(observedSort, { 'marks.score': 1, _id: 1 });
    assert.equal(observedSkip, 5);
    assert.equal(observedLimit, 5);

    const getResponse = await authenticatedRequest('get', `/api/students/${studentId}`);
    assert.equal(getResponse.status, 200);
    assert.equal(getResponse.body.data.rollNumber, 'CS-001');

    const studentInput = {
      name: sampleStudent.name,
      rollNumber: sampleStudent.rollNumber,
      email: sampleStudent.email,
      marks: sampleStudent.marks,
      enrolledAt: sampleStudent.enrolledAt.toISOString(),
      isActive: true
    };
    const createResponse = await authenticatedRequest('post', '/api/students').send(studentInput);
    assert.equal(createResponse.status, 201);
    assert.equal(createResponse.body.data.marks[0].score, 98);

    const putResponse = await authenticatedRequest('put', `/api/students/${studentId}`).send(studentInput);
    assert.equal(putResponse.status, 200);
    assert.equal(putResponse.body.data.email, sampleStudent.email);

    const patchResponse = await authenticatedRequest('patch', `/api/students/${studentId}`).send({ isActive: false });
    assert.equal(patchResponse.status, 200);
    assert.equal(patchResponse.body.data.isActive, false);

    const deleteResponse = await authenticatedRequest('delete', `/api/students/${studentId}`);
    assert.equal(deleteResponse.status, 200);
    assert.match(deleteResponse.body.message, /deleted/i);
  } finally {
    Object.assign(Student, originals);
  }
});

test('student creation validates required fields, email, and mark entries', async () => {
  const response = await authenticatedRequest('post', '/api/students')
    .send({ name: '', email: 'not-an-email', marks: [{ subject: '', score: 'abc' }] });

  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Request validation failed.');
  assert.ok(response.body.details.length >= 4);
});

test('partial student updates require at least one field', async () => {
  const response = await authenticatedRequest('patch', `/api/students/${studentId}`).send({});
  assert.equal(response.status, 400);
  assert.equal(response.body.error, 'Request validation failed.');
});

test('register, login, and refresh issue and rotate JWT token pairs', async () => {
  const originals = {
    findOne: User.findOne,
    create: User.create,
    findByIdAndUpdate: User.findByIdAndUpdate,
    findOneAndUpdate: User.findOneAndUpdate
  };
  const email = 'student@example.com';
  const userId = '507f1f77bcf86cd799439012';
  const testPassword = crypto.randomBytes(16).toString('hex');
  const passwordHash = await bcrypt.hash(testPassword, 4);
  let storedRefreshHash;

  try {
    User.findOne = () => ({
      select: async () => ({ _id: userId, email, password: passwordHash }),
      then: (resolve, reject) => Promise.resolve(null).then(resolve, reject)
    });
    User.create = async () => ({ _id: userId, email });
    User.findByIdAndUpdate = async (id, update) => {
      assert.equal(id, userId);
      storedRefreshHash = update.refreshTokenHash;
    };
    User.findOneAndUpdate = async (filter, update) => {
      if (filter._id !== userId || filter.refreshTokenHash !== storedRefreshHash) return null;
      storedRefreshHash = update.$set.refreshTokenHash;
      return { _id: userId, email };
    };

    const registerResponse = await request(app)
      .post('/api/auth/register')
      .send({ email, password: testPassword });
    assert.equal(registerResponse.status, 201);
    assert.equal(jwt.verify(registerResponse.body.token, process.env.JWT_SECRET).tokenUse, 'access');
    assert.equal(jwt.verify(registerResponse.body.refreshToken, process.env.JWT_REFRESH_SECRET).tokenUse, 'refresh');

    const refreshResponse = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: registerResponse.body.refreshToken });
    assert.equal(refreshResponse.status, 200);
    assert.notEqual(refreshResponse.body.refreshToken, registerResponse.body.refreshToken);

    const reusedTokenResponse = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: registerResponse.body.refreshToken });
    assert.equal(reusedTokenResponse.status, 401);

    const loginResponse = await request(app)
      .post('/api/auth/login')
      .send({ email, password: testPassword });
    assert.equal(loginResponse.status, 200);
    assert.ok(loginResponse.body.refreshToken);
  } finally {
    Object.assign(User, originals);
  }
});
