# Student Management REST API

A Node.js/Express REST API backed by MongoDB and Mongoose, with JWT-protected student routes and a React frontend.

## Requirements

- Node.js 18 or newer
- npm
- MongoDB running locally, or a MongoDB connection URI

## Setup

1. Install dependencies from the project root:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env` and set `MONGODB_URI`, a long `JWT_SECRET`, and a different long `JWT_REFRESH_SECRET`.
3. Ensure MongoDB is available at the configured URI.
4. Start the API and React development server:

   ```sh
   npm run dev
   ```

   The API runs at `http://localhost:3000` and the React app at `http://localhost:5173`. The React dev server proxies `/api` requests to the API.

To run only the API use `npm start`. To create the production frontend bundle use `npm run build`.

## API

All responses use JSON. Student endpoints require `Authorization: Bearer <token>`. Register or log in to receive a token.

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | Create an account and return access and refresh tokens |
| `POST` | `/api/auth/login` | Authenticate and return access and refresh tokens |
| `POST` | `/api/auth/refresh` | Rotate a refresh token and issue a new token pair |
| `GET` | `/api/health` | Check that the API process is responding |
| `GET` | `/api/students` | List students with pagination and filters |
| `GET` | `/api/students/:id` | Retrieve one student |
| `POST` | `/api/students` | Create a student |
| `PUT` | `/api/students/:id` | Replace a student's fields |
| `PATCH` | `/api/students/:id` | Partially update a student |
| `DELETE` | `/api/students/:id` | Delete a student |

Student documents contain exactly these fields: `name` (required string), `rollNumber` (optional unique string), `email` (optional unique email, validated when provided), `marks` (an array of `{ subject, score }` objects, empty by default), `enrolledAt` (date defaulting to the current time), and `isActive` (boolean defaulting to `true`). Each mark requires a subject and numeric score.

The list endpoint supports `page` (default `1`), `limit` (default `20`, maximum `100`), `search` (case-insensitive name search), `sortBy` (`name`, `rollNumber`, `enrolledAt`, or `marks`), and `sortOrder` (`asc` or `desc`). Sorting by `marks` uses the embedded `marks.score` values.

Example:

```sh
curl "http://localhost:3000/api/students?page=1&limit=10&search=ada&sortBy=marks&sortOrder=desc" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

List responses contain `data` and a `pagination` object with `page`, `limit`, `totalItems`, `totalPages`, `sortBy`, and `sortOrder`. Validation errors return HTTP 400 with a `details` array; unauthenticated/invalid tokens return 401; missing records return 404; duplicate unique values return 409.

Registration and login return `token`, `refreshToken`, and `user`. Send the refresh token to `/api/auth/refresh` as `{ "refreshToken": "..." }`; each refresh rotates and invalidates the previous refresh token. Refresh-token hashes are stored server-side. Configure separate long random values for `JWT_SECRET` and `JWT_REFRESH_SECRET`.

## React client

The frontend provides registration/login, create/edit/delete actions, name search, pagination, marks sorting, and API error feedback. It stores the access/refresh token pair in browser local storage, rotates tokens automatically after an expired access token, and sends the access token as a bearer token. `frontend/src/api.js` exports `studentService` methods: `getStudents`, `getStudent`, `createStudent`, `updateStudent`, `patchStudent`, and `deleteStudent`.

## Tests

Run the API route, authentication, and request-validation tests from the project root:

```sh
npm test
```

Build the React application:

```sh
npm run build
```
