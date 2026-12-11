# CINDEX Catalog REST API Documentation

Base URL: `http://localhost:3001/api`

All endpoints accept and return `application/json`. Every record returned includes its Firestore document ID as `"id"`.

GET, PUT, PATCH, and DELETE routes for single records accept either the numeric public ID (for example, `movieId: 101`) or the Firestore document ID. Numeric public IDs are resolved first only after checking the document ID. GET requests are public. POST, PUT, PATCH, and DELETE requests require Firebase Authentication:

```text
Authorization: Bearer <Firebase ID token>
```

---

## Query Parameters for Collection Lists

The following collection list endpoints support query parameters:

- `GET /api/movies`
- `GET /api/genres`
- `GET /api/directors`
- `GET /api/actors`
- `GET /api/movieActors`
- `GET /api/reviews`

Supported parameters:

- Exact field filters: use a response field name as the parameter name.
- `search`: case-insensitive partial text search across collection-specific text fields.
- `limit`: maximum number of records to return.
- `offset`: number of records to skip.

Examples:

```text
GET /api/movies?genreId=1
GET /api/movies?directorId=1&releaseYear=2026
GET /api/movies?search=inception&limit=10&offset=0
GET /api/genres?genreName=action
GET /api/actors?nationality=American&search=tom
GET /api/movieActors?movieId=101&actorId=1
GET /api/reviews?movieId=101&rating=9
GET /api/movies?receivedOscar=true
```

Numeric fields are compared as numbers. Text fields are matched exactly by default, while `search` performs partial case-insensitive matching. Query filtering returns the matching record array, not an object wrapper.

---

## 1. Movies (`/api/movies`)

### Endpoints
- **`GET /api/movies`**
  - **Response (`200`)**: Array of movie objects (returns `[]` if empty).
- **`GET /api/movies/:id`**
  - **Response (`200`)**: `{ id, movieId, title, description, releaseYear, genreId, genreIds?, directorId, duration, rating, receivedOscar, posterURL, backdropURL?, trailerURL }`
  - **Errors**: `404` `{ message: "Movie not found" }`, `500` `{ message: "Error retrieving movie", error }`
- **`POST /api/movies`**
  - **Request Body**:
    - Required: `movieId` (unique positive integer), `title` (string), `description` (string), `genreId` (positive integer referencing `genres.genreId`, or non-empty `genreIds` array), `directorId` (positive integer referencing `directors.directorId`)
    - Optional: `releaseYear` (integer 1888–2100, or `null`), `duration` (number 1–2000, or `null`), `rating` (number 0–10, or `null`), `receivedOscar` (boolean), `posterURL` (`http(s)://` string), `backdropURL` (`http(s)://` string or `null`), `trailerURL` (`http(s)://` string or `null`)
  - **Response (`201`)**: `{ message: "Movie created successfully", movie: { id, ... } }`
  - **Errors**: `400` missing/invalid input or missing `genreId`/`directorId` reference, `409` duplicate `movieId`, `500` server error
- **`PUT /api/movies/:id`**
  - **Request Body**: Any subset of movie fields (`movieId`, `title`, `description`, `releaseYear`, `genreId`, `genreIds`, `directorId`, `duration`, `rating`, `receivedOscar`, `posterURL`, `backdropURL`, `trailerURL`).
  - **Response (`200`)**: `{ message: "Movie updated successfully", movie: { id, ... } }`
  - **Errors**: `400` empty body or invalid input/reference, `404` `{ message: "Movie not found" }`, `409` duplicate `movieId`, `500` server error
- **`PATCH /api/movies/:id`**
  - **Request Body**: Any subset of movie fields (`movieId`, `title`, `description`, `releaseYear`, `genreId`, `genreIds`, `directorId`, `duration`, `rating`, `receivedOscar`, `posterURL`, `backdropURL`, `trailerURL`).
  - **Response (`200`)**: `{ message: "Movie updated successfully", movie: { id, ... } }`
  - **Errors**: `400` empty body or invalid input/reference, `404` `{ message: "Movie not found" }`, `409` duplicate `movieId`, `500` server error
- **`DELETE /api/movies/:id`**
  - **Behavior**: Deletes the movie and batch-deletes all `movieActors` and `reviews` referencing its `movieId`.
  - **Response (`200`)**: `{ message: "Movie deleted successfully (X movieActor(s) and Y review(s) removed)", movie: { id, ... }, removedMovieActors, removedReviews }`
  - **Errors**: `404` `{ message: "Movie not found" }`, `500` server error

### Postman Test Checklist — Movies

| # | Test Case | Method & Endpoint | Expected Status |
|---|-----------|-------------------|-----------------|
| 1 | GET all (including empty collection) | `GET /api/movies` | `200` (`[]` or array) |
| 2 | GET by valid ID | `GET /api/movies/:id` | `200` (movie object) |
| 3 | GET by invalid ID | `GET /api/movies/invalid-id` | `404` |
| 4 | POST valid | `POST /api/movies` | `201` |
| 5 | POST missing required field | `POST /api/movies` | `400` |
| 6 | POST invalid reference (`genreId` / `directorId`) | `POST /api/movies` | `400` |
| 7 | POST duplicate numeric `movieId` | `POST /api/movies` | `409` |
| 8 | PUT valid | `PUT /api/movies/:id` | `200` |
| 9 | PUT empty body | `PUT /api/movies/:id` | `400` |
| 10 | PUT nonexistent ID | `PUT /api/movies/nonexistent-id` | `404` |
| 11 | DELETE valid (cascade deletes cast & reviews) | `DELETE /api/movies/:id` | `200` |
| 12 | DELETE blocked by references | `DELETE /api/movies/:id` | N/A (Movies cascade-delete dependent cast credits & reviews) |

---

## 2. Genres (`/api/genres`)

### Endpoints
- **`GET /api/genres`**
  - **Response (`200`)**: Array of genre objects (returns `[]` if empty).
- **`GET /api/genres/:id`**
  - **Response (`200`)**: `{ id, genreId, genreName, description }`
  - **Errors**: `404` `{ message: "Genre not found" }`, `500` server error
- **`POST /api/genres`**
  - **Request Body**:
    - Required: `genreId` (unique positive integer), `genreName` (string)
    - Optional: `description` (string)
  - **Response (`201`)**: `{ message: "Genre created successfully", genre: { id, ... } }`
  - **Errors**: `400` missing/invalid input, `409` duplicate `genreId`, `500` server error
- **`PUT /api/genres/:id`**
  - **Request Body**: Any subset of `genreId`, `genreName`, `description`.
  - **Response (`200`)**: `{ message: "Genre updated successfully", genre: { id, ... } }`
  - **Errors**: `400` empty body or invalid input, `404` `{ message: "Genre not found" }`, `409` duplicate `genreId`, `500` server error
- **`PATCH /api/genres/:id`**
  - **Request Body**: Any subset of `genreId`, `genreName`, `description`.
  - **Response (`200`)**: `{ message: "Genre updated successfully", genre: { id, ... } }`
  - **Errors**: `400` empty body or invalid input, `404` `{ message: "Genre not found" }`, `409` duplicate `genreId`, `500` server error
- **`DELETE /api/genres/:id`**
  - **Response (`200`)**: `{ message: "Genre deleted successfully", genre: { id, ... } }`
  - **Errors**: `404` `{ message: "Genre not found" }`, `409` blocked if any movie references `genreId`, `500` server error

### Postman Test Checklist — Genres

| # | Test Case | Method & Endpoint | Expected Status |
|---|-----------|-------------------|-----------------|
| 1 | GET all (including empty collection) | `GET /api/genres` | `200` (`[]` or array) |
| 2 | GET by valid ID | `GET /api/genres/:id` | `200` (genre object) |
| 3 | GET by invalid ID | `GET /api/genres/invalid-id` | `404` |
| 4 | POST valid | `POST /api/genres` | `201` |
| 5 | POST missing required field | `POST /api/genres` | `400` |
| 6 | POST invalid reference | `POST /api/genres` | N/A (Genres has no foreign keys) |
| 7 | POST duplicate numeric `genreId` | `POST /api/genres` | `409` |
| 8 | PUT valid | `PUT /api/genres/:id` | `200` |
| 9 | PUT empty body | `PUT /api/genres/:id` | `400` |
| 10 | PUT nonexistent ID | `PUT /api/genres/nonexistent-id` | `404` |
| 11 | DELETE valid | `DELETE /api/genres/:id` | `200` |
| 12 | DELETE blocked by references (used by movie) | `DELETE /api/genres/:id` | `409` |

---

## 3. Directors (`/api/directors`)

### Endpoints
- **`GET /api/directors`**
  - **Response (`200`)**: Array of director objects (returns `[]` if empty).
- **`GET /api/directors/:id`**
  - **Response (`200`)**: `{ id, directorId, firstName, lastName, nationality, birthyear }`
  - **Errors**: `404` `{ message: "Director not found" }`, `500` server error
- **`POST /api/directors`**
  - **Request Body**:
    - Required: `directorId` (unique positive integer), `firstName` (string), `lastName` (string)
    - Optional: `nationality` (string), `birthyear` (integer 1800–2100, or `null`)
  - **Response (`201`)**: `{ message: "Director created successfully", director: { id, ... } }`
  - **Errors**: `400` missing/invalid input, `409` duplicate `directorId`, `500` server error
- **`PUT /api/directors/:id`**
  - **Request Body**: Any subset of `directorId`, `firstName`, `lastName`, `nationality`, `birthyear`.
  - **Response (`200`)**: `{ message: "Director updated successfully", director: { id, ... } }`
  - **Errors**: `400` empty body or invalid input, `404` `{ message: "Director not found" }`, `409` duplicate `directorId`, `500` server error
- **`PATCH /api/directors/:id`**
  - **Request Body**: Any subset of `directorId`, `firstName`, `lastName`, `nationality`, `birthyear`.
  - **Response (`200`)**: `{ message: "Director updated successfully", director: { id, ... } }`
  - **Errors**: `400` empty body or invalid input, `404` `{ message: "Director not found" }`, `409` duplicate `directorId`, `500` server error
- **`DELETE /api/directors/:id`**
  - **Response (`200`)**: `{ message: "Director deleted successfully", director: { id, ... } }`
  - **Errors**: `404` `{ message: "Director not found" }`, `409` blocked if any movie references `directorId`, `500` server error

### Postman Test Checklist — Directors

| # | Test Case | Method & Endpoint | Expected Status |
|---|-----------|-------------------|-----------------|
| 1 | GET all (including empty collection) | `GET /api/directors` | `200` (`[]` or array) |
| 2 | GET by valid ID | `GET /api/directors/:id` | `200` (director object) |
| 3 | GET by invalid ID | `GET /api/directors/invalid-id` | `404` |
| 4 | POST valid | `POST /api/directors` | `201` |
| 5 | POST missing required field | `POST /api/directors` | `400` |
| 6 | POST invalid reference | `POST /api/directors` | N/A (Directors has no foreign keys) |
| 7 | POST duplicate numeric `directorId` | `POST /api/directors` | `409` |
| 8 | PUT valid | `PUT /api/directors/:id` | `200` |
| 9 | PUT empty body | `PUT /api/directors/:id` | `400` |
| 10 | PUT nonexistent ID | `PUT /api/directors/nonexistent-id` | `404` |
| 11 | DELETE valid | `DELETE /api/directors/:id` | `200` |
| 12 | DELETE blocked by references (used by movie) | `DELETE /api/directors/:id` | `409` |

---

## 4. Actors (`/api/actors`)

### Endpoints
- **`GET /api/actors`**
  - **Response (`200`)**: Array of actor objects (returns `[]` if empty).
- **`GET /api/actors/:id`**
  - **Response (`200`)**: `{ id, actorId, firstName, lastName, nationality, birthyear }`
  - **Errors**: `404` `{ message: "Actor not found" }`, `500` server error
- **`POST /api/actors`**
  - **Request Body**:
    - Required: `actorId` (unique positive integer), `firstName` (string), `lastName` (string)
    - Optional: `nationality` (string), `birthyear` (integer 1800–2100, or `null`)
  - **Response (`201`)**: `{ message: "Actor created successfully", actor: { id, ... } }`
  - **Errors**: `400` missing/invalid input, `409` duplicate `actorId`, `500` server error
- **`PUT /api/actors/:id`**
  - **Request Body**: Any subset of `actorId`, `firstName`, `lastName`, `nationality`, `birthyear`.
  - **Response (`200`)**: `{ message: "Actor updated successfully", actor: { id, ... } }`
  - **Errors**: `400` empty body or invalid input, `404` `{ message: "Actor not found" }`, `409` duplicate `actorId`, `500` server error
- **`PATCH /api/actors/:id`**
  - **Request Body**: Any subset of `actorId`, `firstName`, `lastName`, `nationality`, `birthyear`.
  - **Response (`200`)**: `{ message: "Actor updated successfully", actor: { id, ... } }`
  - **Errors**: `400` empty body or invalid input, `404` `{ message: "Actor not found" }`, `409` duplicate `actorId`, `500` server error
- **`DELETE /api/actors/:id`**
  - **Response (`200`)**: `{ message: "Actor deleted successfully", actor: { id, ... } }`
  - **Errors**: `404` `{ message: "Actor not found" }`, `409` blocked if any `movieActors` record references `actorId`, `500` server error

### Postman Test Checklist — Actors

| # | Test Case | Method & Endpoint | Expected Status |
|---|-----------|-------------------|-----------------|
| 1 | GET all (including empty collection) | `GET /api/actors` | `200` (`[]` or array) |
| 2 | GET by valid ID | `GET /api/actors/:id` | `200` (actor object) |
| 3 | GET by invalid ID | `GET /api/actors/invalid-id` | `404` |
| 4 | POST valid | `POST /api/actors` | `201` |
| 5 | POST missing required field | `POST /api/actors` | `400` |
| 6 | POST invalid reference | `POST /api/actors` | N/A (Actors has no foreign keys) |
| 7 | POST duplicate numeric `actorId` | `POST /api/actors` | `409` |
| 8 | PUT valid | `PUT /api/actors/:id` | `200` |
| 9 | PUT empty body | `PUT /api/actors/:id` | `400` |
| 10 | PUT nonexistent ID | `PUT /api/actors/nonexistent-id` | `404` |
| 11 | DELETE valid | `DELETE /api/actors/:id` | `200` |
| 12 | DELETE blocked by references (used in `movieActors`) | `DELETE /api/actors/:id` | `409` |

---

## 5. MovieActors (`/api/movieActors`)

### Endpoints
- **`GET /api/movieActors`**
  - **Response (`200`)**: Array of cast credit objects (returns `[]` if empty).
- **`GET /api/movieActors/:id`**
  - **Response (`200`)**: `{ id, movieActorId, movieId, actorId, characterName }`
  - **Errors**: `404` `{ message: "MovieActor not found" }`, `500` server error
- **`POST /api/movieActors`**
  - **Request Body**:
    - Required: `movieActorId` (unique positive integer), `movieId` (positive integer referencing `movies.movieId`), `actorId` (positive integer referencing `actors.actorId`)
    - Optional: `characterName` (string)
  - **Response (`201`)**: `{ message: "MovieActor created successfully", movieActor: { id, ... } }`
  - **Errors**: `400` missing/invalid input or missing `movieId`/`actorId` reference, `409` duplicate `movieActorId`, `500` server error
- **`PUT /api/movieActors/:id`**
  - **Request Body**: Any subset of `movieActorId`, `movieId`, `actorId`, `characterName`.
  - **Response (`200`)**: `{ message: "MovieActor updated successfully", movieActor: { id, ... } }`
  - **Errors**: `400` empty body or invalid input/reference, `404` `{ message: "MovieActor not found" }`, `409` duplicate `movieActorId`, `500` server error
- **`PATCH /api/movieActors/:id`**
  - **Request Body**: Any subset of `movieActorId`, `movieId`, `actorId`, `characterName`.
  - **Response (`200`)**: `{ message: "MovieActor updated successfully", movieActor: { id, ... } }`
  - **Errors**: `400` empty body or invalid input/reference, `404` `{ message: "MovieActor not found" }`, `409` duplicate `movieActorId`, `500` server error
- **`DELETE /api/movieActors/:id`**
  - **Response (`200`)**: `{ message: "MovieActor deleted successfully", movieActor: { id, ... } }`
  - **Errors**: `404` `{ message: "MovieActor not found" }`, `500` server error

### Postman Test Checklist — MovieActors

| # | Test Case | Method & Endpoint | Expected Status |
|---|-----------|-------------------|-----------------|
| 1 | GET all (including empty collection) | `GET /api/movieActors` | `200` (`[]` or array) |
| 2 | GET by valid ID | `GET /api/movieActors/:id` | `200` (movieActor object) |
| 3 | GET by invalid ID | `GET /api/movieActors/invalid-id` | `404` |
| 4 | POST valid | `POST /api/movieActors` | `201` |
| 5 | POST missing required field | `POST /api/movieActors` | `400` |
| 6 | POST invalid reference (`movieId` / `actorId`) | `POST /api/movieActors` | `400` |
| 7 | POST duplicate numeric `movieActorId` | `POST /api/movieActors` | `409` |
| 8 | PUT valid | `PUT /api/movieActors/:id` | `200` |
| 9 | PUT empty body | `PUT /api/movieActors/:id` | `400` |
| 10 | PUT nonexistent ID | `PUT /api/movieActors/nonexistent-id` | `404` |
| 11 | DELETE valid | `DELETE /api/movieActors/:id` | `200` |
| 12 | DELETE blocked by references | `DELETE /api/movieActors/:id` | N/A (Join records are not referenced by other collections) |

---

## 6. Reviews (`/api/reviews`)

### Endpoints
- **`GET /api/reviews`**
  - **Response (`200`)**: Array of review objects (returns `[]` if empty).
- **`GET /api/reviews/:id`**
  - **Response (`200`)**: `{ id, reviewId, movieId, reviewerName, rating, comment, reviewDate }`
  - **Errors**: `404` `{ message: "Review not found" }`, `500` server error
- **`POST /api/reviews`**
  - **Request Body**:
    - Required: `reviewId` (unique positive integer), `movieId` (positive integer referencing `movies.movieId`), `reviewerName` (string), `rating` (number 0–10)
    - Optional: `comment` (string), `reviewDate` (string)
  - **Response (`201`)**: `{ message: "Review created successfully", review: { id, ... } }`
  - **Errors**: `400` missing/invalid input or missing `movieId` reference, `409` duplicate `reviewId`, `500` server error
- **`PUT /api/reviews/:id`**
  - **Request Body**: Any subset of `reviewId`, `movieId`, `reviewerName`, `rating`, `comment`, `reviewDate`.
  - **Response (`200`)**: `{ message: "Review updated successfully", review: { id, ... } }`
  - **Errors**: `400` empty body or invalid input/reference, `404` `{ message: "Review not found" }`, `409` duplicate `reviewId`, `500` server error
- **`PATCH /api/reviews/:id`**
  - **Request Body**: Any subset of `reviewId`, `movieId`, `reviewerName`, `rating`, `comment`, `reviewDate`.
  - **Response (`200`)**: `{ message: "Review updated successfully", review: { id, ... } }`
  - **Errors**: `400` empty body or invalid input/reference, `404` `{ message: "Review not found" }`, `409` duplicate `reviewId`, `500` server error
- **`DELETE /api/reviews/:id`**
  - **Response (`200`)**: `{ message: "Review deleted successfully", review: { id, ... } }`
  - **Errors**: `404` `{ message: "Review not found" }`, `500` server error

### Postman Test Checklist — Reviews

| # | Test Case | Method & Endpoint | Expected Status |
|---|-----------|-------------------|-----------------|
| 1 | GET all (including empty collection) | `GET /api/reviews` | `200` (`[]` or array) |
| 2 | GET by valid ID | `GET /api/reviews/:id` | `200` (review object) |
| 3 | GET by invalid ID | `GET /api/reviews/invalid-id` | `404` |
| 4 | POST valid | `POST /api/reviews` | `201` |
| 5 | POST missing required field | `POST /api/reviews` | `400` |
| 6 | POST invalid reference (`movieId`) | `POST /api/reviews` | `400` |
| 7 | POST duplicate numeric `reviewId` | `POST /api/reviews` | `409` |
| 8 | PUT valid | `PUT /api/reviews/:id` | `200` |
| 9 | PUT empty body | `PUT /api/reviews/:id` | `400` |
| 10 | PUT nonexistent ID | `PUT /api/reviews/nonexistent-id` | `404` |
| 11 | DELETE valid | `DELETE /api/reviews/:id` | `200` |
| 12 | DELETE blocked by references | `DELETE /api/reviews/:id` | N/A (Reviews are not referenced by other collections) |
