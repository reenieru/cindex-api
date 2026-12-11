# CINDEX API

REST API server for the CINDEX movie catalog, built with Node.js, Express, Firestore, and Firebase Authentication.

## Table of Contents

- [Requirements](#requirements)
- [Installation](#installation)
- [Firebase Configuration](#firebase-configuration)
- [Clone the Repository](#clone-the-repository)
- [Environment Variables](#environment-variables)
- [Running the Server](#running-the-server)
- [Authentication](#authentication)
- [Record Ownership](#record-ownership)
- [API Routes](#api-routes)
- [Postman Collection](#postman-collection)
- [Numeric and Document IDs](#numeric-and-document-ids)
- [Movie Request Example](#movie-request-example)
- [Project Structure](#project-structure)
- [Query Parameters](#query-parameters)
- [Deployment](#deployment)
- [Troubleshooting](#troubleshooting)
- [Security](#security)
- [API Documentation](#api-documentation)
- [Repository](#repository)
- [Firebase Collections](#firebase-collections)

## Requirements

- Node.js 18 or newer
- npm
- A Firebase project
- A Firebase service-account JSON file

## Installation

```bash
npm install
```

## Firebase Configuration

1. Open Firebase Console.
2. Select the CINDEX project.
3. Open **Project settings → Service accounts**.
4. Generate a new private key.
5. Save the downloaded file as:

```text
credentials/serviceAccountKey.json
```

Do not commit or share this file. The repository ignores the entire `credentials/` directory and `.env` files.

## Clone the Repository

```bash
git clone https://github.com/reenieru/cindex-api.git
cd cindex-api
npm install
```

Place `credentials/serviceAccountKey.json` inside the cloned repository before starting the server.

## Environment Variables

The server currently reads environment variables directly from the process. It does not use a `.env` loader package.

For macOS or Linux, set variables in the terminal before starting:

```bash
export PORT=3001
export CORS_ORIGIN="http://localhost:5173,https://your-frontend-domain.example"
npm start
```

For PowerShell:

```powershell
$env:PORT="3001"
$env:CORS_ORIGIN="http://localhost:5173,https://your-frontend-domain.example"
npm start
```

If `PORT` is omitted, it defaults to `3001`. Separate multiple CORS origins with commas.

A `.env` file can be used on a hosting platform that supports environment-variable injection, but it is not loaded automatically by this server.

## Running the Server

```bash
npm start
```

The API will be available at:

```text
http://localhost:3001/api
```

Health check:

```text
http://localhost:3001/api/health
```

## Authentication

Protected operations require a Firebase ID token:

```text
Authorization: Bearer <FIREBASE_ID_TOKEN>
```

POST, PUT, PATCH, and DELETE requests require authentication. GET requests are public.

Obtain the token by signing up or signing in through Firebase Authentication. The Firebase response includes:

- `idToken`: send this as the Bearer token.
- `refreshToken`: exchange this for a new ID token after expiration.
- `expiresIn`: normally `3600` seconds, approximately one hour.

Authentication outcomes:

| Scenario | Status | Message |
|---|---:|---|
| Missing Authorization header or Bearer token | `401` | Authentication required |
| Invalid, malformed, revoked, or expired token | `401` | Invalid or expired authentication token |
| Valid token | Request continues | Protected operation executes |

Example header:

```text
Authorization: Bearer eyJhbGciOiJSUzI1NiIs...
```

## Record Ownership

Created records include `userId`, which contains the Firebase UID of the account that created them.

PUT, PATCH, and DELETE operations allow only the matching owner account to modify or remove a record. A different authenticated account receives:

```text
403 Forbidden
```

GET operations do not require authentication or ownership.

## Firebase Collections

The server stores records in these Firestore collections:

| Collection | Numeric ID field | Main fields |
|---|---|---|
| `movies` | `movieId` | `title`, `description`, `releaseYear`, `genreId`, `genreIds`, `directorId`, `duration`, `rating`, `receivedOscar`, `posterURL`, `backdropURL`, `trailerURL`, `userId` |
| `genres` | `genreId` | `genreName`, `description`, `userId` |
| `directors` | `directorId` | `firstName`, `lastName`, `nationality`, `birthyear`, `userId` |
| `actors` | `actorId` | `firstName`, `lastName`, `nationality`, `birthyear`, `userId` |
| `movieActors` | `movieActorId` | `movieId`, `actorId`, `characterName`, `userId` |
| `reviews` | `reviewId` | `movieId`, `reviewerName`, `rating`, `comment`, `reviewDate`, `userId` |

### Relationships

- A movie references one or more genres through `genreId` or `genreIds`.
- A movie references a director through `directorId`.
- A `movieActors` record connects a movie and actor through `movieId` and `actorId`.
- A review belongs to a movie through `movieId`.
- `userId` records the Firebase UID of the account that created the record.

### Firestore document and public IDs

Each Firestore document also has an automatically generated document ID, shown by the API as `id`.

The API accepts both the document ID and the collection's numeric public ID:

```text
GET /api/movies/101
GET /api/movies/0V2Hm21ERnrOJiBLanZr
```

Numeric public IDs must be unique inside their collection.

## API Routes

| Resource | Base URL |
|---|---|
| Health | `/api/health` |
| Movies | `/api/movies` |
| Genres | `/api/genres` |
| Directors | `/api/directors` |
| Actors | `/api/actors` |
| Movie Actors | `/api/movieActors` |
| Reviews | `/api/reviews` |

Supported methods:

```text
GET     /api/<resource>
GET     /api/<resource>/<id>
POST    /api/<resource>
PUT     /api/<resource>/<id>
PATCH   /api/<resource>/<id>
DELETE  /api/<resource>/<id>
```

## Postman Collection

A Postman collection can organize the API requests by resource and authentication flow.

### Recommended collection structure

```text
CINDEX API
├── Authentication
│   ├── Sign Up
│   ├── Sign In
│   └── Refresh ID Token
├── Health
│   └── Health Check
├── Movies
│   ├── GET All Movies
│   ├── GET Movie by ID
│   ├── POST Create Movie
│   ├── PUT Update Movie
│   ├── PATCH Update Movie
│   └── DELETE Movie
├── Genres
├── Directors
├── Actors
├── Movie Actors
└── Reviews
```

### Recommended environment variables

| Variable | Example value |
|---|---|
| `API_URL` | `http://localhost:3001/api` |
| `FIREBASE_API_KEY` | Firebase Web API key |
| `ID_TOKEN` | Leave blank; set automatically after sign-in |
| `REFRESH_TOKEN` | Leave blank; set automatically after sign-in |

### Sign-in token script

Add this script in the **Tests** tab of the Firebase Sign Up or Sign In request:

```javascript
const response = pm.response.json();

pm.test("Authentication succeeded", function () {
    pm.expect(pm.response.code).to.equal(200);
});

if (response.idToken) {
    pm.environment.set("ID_TOKEN", response.idToken);
    pm.environment.set("REFRESH_TOKEN", response.refreshToken);
    pm.environment.set("USER_ID", response.localId);
}
```

For protected requests, select **Bearer Token** authorization and enter:

```text
{{ID_TOKEN}}
```

Run Sign Up or Sign In before testing POST, PUT, PATCH, or DELETE requests.

## Numeric and Document IDs

Single-record routes accept both:

- The numeric public field, such as `movieId`, `genreId`, `directorId`, `actorId`, `movieActorId`, or `reviewId`
- The Firestore document ID

Examples:

```text
GET /api/movies/101
GET /api/movies/0V2Hm21ERnrOJiBLanZr
```

## Movie Request Example

### Create

```http
POST /api/movies
Authorization: Bearer <FIREBASE_ID_TOKEN>
Content-Type: application/json
```

```json
{
  "movieId": 101,
  "title": "Example Movie",
  "description": "Created through the CINDEX API",
  "releaseYear": 2026,
  "genreId": 1,
  "directorId": 1,
  "duration": 120,
  "rating": 8.5,
  "receivedOscar": false,
  "posterURL": "https://example.com/poster.jpg"
}
```

## Partial Update

```http
PATCH /api/movies/101
Authorization: Bearer <FIREBASE_ID_TOKEN>
Content-Type: application/json
```

```json
{
  "rating": 9.2
}
```

## Delete

```http
DELETE /api/movies/101
Authorization: Bearer <FIREBASE_ID_TOKEN>
```

Deleting a movie also deletes linked movie-actor and review records.

## Security

Never commit or publish:

- `credentials/serviceAccountKey.json`
- Firebase private keys
- Refresh tokens
- ID tokens
- `.env` files containing secrets

The repository `.gitignore` excludes credential and environment files.

## API Documentation

See `API_DOCUMENTATION.md` for endpoint details and Postman test checklists.

## Query Parameters

Collection list endpoints support exact field filters, text search, and pagination:

```text
search=<text>
limit=<number>
offset=<number>
```

Examples:

```text
GET /api/movies?genreId=1
GET /api/movies?directorId=1&releaseYear=2026
GET /api/movies?receivedOscar=true
GET /api/movies?receivedOscar=false
GET /api/movies?search=dune&limit=10&offset=0
GET /api/genres?genreName=Action
GET /api/actors?nationality=American&search=tom
GET /api/movieActors?movieId=101&actorId=1
GET /api/reviews?movieId=101&rating=9
```

Numeric fields are compared as numbers. Boolean fields such as `receivedOscar` accept `true` or `false`. The `search` parameter performs partial, case-insensitive text matching. `limit` controls page size, and `offset` skips records.

### Path Parameters

Single-record endpoints use `:id` as a path parameter:

```text
GET    /api/<resource>/<id>
PUT    /api/<resource>/<id>
PATCH  /api/<resource>/<id>
DELETE /api/<resource>/<id>
```

The `id` path parameter accepts either the numeric public ID or the Firestore document ID:

| Collection | Numeric path parameter | Example |
|---|---|---|
| Movies | `movieId` | `/api/movies/101` |
| Genres | `genreId` | `/api/genres/1` |
| Directors | `directorId` | `/api/directors/1` |
| Actors | `actorId` | `/api/actors/1` |
| Movie Actors | `movieActorId` | `/api/movieActors/1` |
| Reviews | `reviewId` | `/api/reviews/1` |

A Firestore document ID can also replace the numeric ID:

```text
GET /api/movies/0V2Hm21ERnrOJiBLanZr
PUT /api/movies/0V2Hm21ERnrOJiBLanZr
PATCH /api/movies/0V2Hm21ERnrOJiBLanZr
DELETE /api/movies/0V2Hm21ERnrOJiBLanZr
```

## Project Structure

```text
cindex-api/
├── configuration/
│   └── firebaseConfig.js
├── controllers/
├── credentials/
│   └── serviceAccountKey.json
├── routes/
├── utils/
├── .gitignore
├── API_DOCUMENTATION.md
├── README.md
├── package.json
├── package-lock.json
└── server.js
```

- `server.js` initializes Express and mounts routes.
- `routes/` connects HTTP methods and paths to controllers.
- `controllers/` contains CRUD and query filtering logic.
- `configuration/` initializes Firebase Admin and Firestore.
- `utils/` contains authentication and shared validation helpers.

## Deployment

Set these environment values in the hosting platform:

```text
PORT=<hosting-platform-port>
CORS_ORIGIN=https://your-frontend-domain.example
```

Upload or securely configure the Firebase credentials outside Git. Recommended approaches:

- Host the service-account JSON as an environment secret and update `firebaseConfig.js` to use it.
- Use the hosting provider's Firebase/GCP service-account integration.
- Use application default credentials where supported.

The server entry point is `server.js`. A typical hosting start command is:

```bash
npm start
```

Before deployment, confirm:

1. The service-account credentials are available to the server.
2. The frontend domain is included in `CORS_ORIGIN`.
3. Firebase Authentication is enabled.
4. Firestore is created and accessible.
5. The provider platform assigns the public `PORT` environment variable.

## Troubleshooting

Common issues and solutions:

- **Server fails to start**: Check Node.js and npm versions. Ensure all dependencies are installed.
- **Cannot connect to Firestore**: Verify `credentials/serviceAccountKey.json` path and permissions.
- **CORS errors**: Ensure `CORS_ORIGIN` includes the frontend URL. Check browser console for details.
- **Authentication errors**: Confirm Firebase ID token is valid and not expired. Check token format in the request.
- **Authentication required**: Send a valid Firebase ID token:

  ```text
  Authorization: Bearer <FIREBASE_ID_TOKEN>
  ```

- **Invalid or expired authentication token**: Sign in again or refresh the ID token using the Firebase refresh-token endpoint.
- **Forbidden**: The authenticated account is not the owner of the record. Sign in with the account that created the record.
- **CORS origin not allowed**: Add the frontend origin to `CORS_ORIGIN`:

  ```bash
  export CORS_ORIGIN="http://localhost:5173,https://your-frontend-domain.example"
  ```

- **Firebase credential not found**: Verify that `credentials/serviceAccountKey.json` exists and that `firebaseConfig.js` points to the correct path.

Never use the public Firebase web API key or expose the private service-account key as an environment value in frontend code.

## Repository

This project is hosted on GitHub:

- **Repository**: [https://github.com/reenieru/cindex-api](https://github.com/reenieru/cindex-api)
- **Issues**: Report bugs or request features via GitHub Issues.
- **Pull Requests**: Contributions are welcome! Submit a pull request for review.

## Firebase Collections

Firestore collections and fields used by the API:

| Collection | Document ID | Fields |
|---|---|---|
| movies | movieId \| auto-generated | title, description, releaseYear, genreId, directorId, duration, rating, receivedOscar, posterURL, userId |
| genres | genreId \| auto-generated | genreName, userId |
| directors | directorId \| auto-generated | name, bio, birthdate, nationality, userId |
| actors | actorId \| auto-generated | name, bio, birthdate, nationality, userId |
| movieActors | movieActorId \| auto-generated | movieId, actorId, userId |
| reviews | reviewId \| auto-generated | movieId, rating, comment, userId |

- `userId` is the Firebase UID of the record creator.
- Auto-generated IDs are created by Firestore if not provided.
