# CINDEX API

REST API server for the CINDEX movie catalog, built with Node.js, Express, Firestore, and Firebase Authentication.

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

Place the Firebase service-account key at:

```text
credentials/serviceAccountKey.json
```

The credentials directory is ignored by Git and must never be committed.

## Environment Variables

Create a `.env` file only if you add an environment-variable loader or configure them in your terminal or hosting service.

```text
PORT=3001
CORS_ORIGIN=http://localhost:5173
```

`PORT` defaults to `3001`. Add allowed frontend origins as a comma-separated `CORS_ORIGIN` value when needed.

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
