const db = require('../configuration/firebaseConfig');
const {
  isMissing,
  trimString,
  isSafeUrlOrEmpty,
  parsePositiveInt,
  parseOptionalNumber,
  isNumericIdUnique,
  recordExistsByNumericId,
  findMovieDependencies,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
} = require('../utils/validators');

const getAllMovies = async (req, res) => {
  try {
    const snapshot = await db.collection('movies').get();
    const result = filterAndPaginateDocuments(snapshot, req.query, {
      numericFields: ['movieId', 'releaseYear', 'genreId', 'directorId', 'duration', 'rating'],
      booleanFields: ['receivedOscar'],
      searchFields: ['title', 'description', 'posterURL', 'trailerURL'],
    });
    res.status(200).json(result.records);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving movies', error: error.message });
  }
};

const getMovieById = async (req, res) => {
  try {
    const identifier = req.params.id;

    // Preserve support for Firestore document IDs.
    const documentMovie = await db.collection('movies').doc(identifier).get();
    if (documentMovie.exists) {
      return res.status(200).json({ id: documentMovie.id, ...documentMovie.data() });
    }

    // Fall back to the numeric movieId field.
    const numericId = parsePositiveInt(identifier, 'Movie ID');
    if (!numericId.valid) {
      return res.status(404).json({ message: 'Movie not found' });
    }

    const snapshot = await db
      .collection('movies')
      .where('movieId', '==', numericId.value)
      .limit(1)
      .get();

    if (snapshot.empty) {
      return res.status(404).json({ message: 'Movie not found' });
    }

    const movie = snapshot.docs[0];
    return res.status(200).json({ id: movie.id, ...movie.data() });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving movie', error: error.message });
  }
};

const createMovie = async (req, res) => {
  try {
    const {
      movieId,
      title,
      description,
      releaseYear,
      genreId,
      genreIds,
      directorId,
      duration,
      rating,
      receivedOscar,
      posterURL,
      backdropURL,
      trailerURL,
    } = req.body || {};

    const parsedMovieId = parsePositiveInt(movieId, 'Movie ID');
    if (!parsedMovieId.valid) {
      return res.status(400).json({ message: parsedMovieId.message });
    }

    if (isMissing(title) || isMissing(description)) {
      return res.status(400).json({ message: 'Movie ID, title, and description are required' });
    }

    const isUnique = await isNumericIdUnique('movies', 'movieId', parsedMovieId.value);
    if (!isUnique) {
      return res.status(409).json({ message: `Movie ID ${parsedMovieId.value} is already in use` });
    }

    let resolvedGenreIds = [];
    if (Array.isArray(genreIds) && genreIds.length > 0) {
      for (const gid of genreIds) {
        const parsedGid = parsePositiveInt(gid, 'Genre ID');
        if (!parsedGid.valid) {
          return res.status(400).json({ message: parsedGid.message });
        }
        const genreExists = await recordExistsByNumericId('genres', 'genreId', parsedGid.value);
        if (!genreExists) {
          return res.status(400).json({ message: `Genre with genreId ${parsedGid.value} does not exist` });
        }
        if (!resolvedGenreIds.includes(parsedGid.value)) {
          resolvedGenreIds.push(parsedGid.value);
        }
      }
    } else {
      const parsedGenreId = parsePositiveInt(genreId, 'Genre ID');
      if (!parsedGenreId.valid) {
        return res.status(400).json({ message: parsedGenreId.message });
      }
      const genreExists = await recordExistsByNumericId('genres', 'genreId', parsedGenreId.value);
      if (!genreExists) {
        return res.status(400).json({ message: `Genre with genreId ${parsedGenreId.value} does not exist` });
      }
      resolvedGenreIds = [parsedGenreId.value];
    }

    const parsedDirectorId = parsePositiveInt(directorId, 'Director ID');
    if (!parsedDirectorId.valid) {
      return res.status(400).json({ message: parsedDirectorId.message });
    }
    const directorExists = await recordExistsByNumericId('directors', 'directorId', parsedDirectorId.value);
    if (!directorExists) {
      return res.status(400).json({ message: `Director with directorId ${parsedDirectorId.value} does not exist` });
    }

    const parsedYear = parseOptionalNumber(releaseYear, 'Release year', {
      min: 1888,
      max: 2100,
      integer: true,
    });
    if (!parsedYear.valid) {
      return res.status(400).json({ message: parsedYear.message });
    }

    const parsedDuration = parseOptionalNumber(duration, 'Duration', { min: 1, max: 2000 });
    if (!parsedDuration.valid) {
      return res.status(400).json({ message: parsedDuration.message });
    }

    const parsedRating = parseOptionalNumber(rating, 'Rating', { min: 0, max: 10 });
    if (!parsedRating.valid) {
      return res.status(400).json({ message: parsedRating.message });
    }

    if (!isSafeUrlOrEmpty(posterURL) || !isSafeUrlOrEmpty(backdropURL) || !isSafeUrlOrEmpty(trailerURL)) {
      return res.status(400).json({ message: 'Media URLs must use http:// or https:// links' });
    }

    const movieData = {
      movieId: parsedMovieId.value,
      title: trimString(title).slice(0, 200),
      description: trimString(description).slice(0, 2000),
      releaseYear: parsedYear.value,
      genreId: resolvedGenreIds[0],
      ...(Array.isArray(genreIds) && genreIds.length > 0 && { genreIds: resolvedGenreIds }),
      directorId: parsedDirectorId.value,
      duration: parsedDuration.value,
      rating: parsedRating.value,
      receivedOscar: Boolean(receivedOscar),
      posterURL: trimString(posterURL).slice(0, 1000),
      ...(backdropURL !== undefined && {
        backdropURL: trimString(backdropURL) === '' ? null : trimString(backdropURL).slice(0, 1000),
      }),
      trailerURL: trimString(trailerURL) === '' ? null : trimString(trailerURL).slice(0, 1000),
      userId: req.user.uid,
    };

    const docRef = await db.collection('movies').add(movieData);
    res.status(201).json({
      message: 'Movie created successfully',
      movie: { id: docRef.id, ...movieData },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating movie', error: error.message });
  }
};

const updateMovie = async (req, res) => {
  try {
    const movieSnap = await resolveDocumentByIdentifier('movies', 'movieId', req.params.id);
    if (!movieSnap) return res.status(404).json({ message: 'Movie not found' });

    const movieRef = movieSnap.ref;
    const existingMovie = movieSnap.data();
    if (existingMovie.userId && existingMovie.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can update this movie',
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Please provide movie information to update' });
    }

    const updates = {};
    const body = req.body;

    if (body.movieId !== undefined) {
      const parsedMovieId = parsePositiveInt(body.movieId, 'Movie ID');
      if (!parsedMovieId.valid) {
        return res.status(400).json({ message: parsedMovieId.message });
      }
      const isUnique = await isNumericIdUnique('movies', 'movieId', parsedMovieId.value, movieSnap.id);
      if (!isUnique) {
        return res.status(409).json({ message: `Movie ID ${parsedMovieId.value} is already in use` });
      }
      updates.movieId = parsedMovieId.value;
    }

    if (body.title !== undefined) {
      if (isMissing(body.title)) {
        return res.status(400).json({ message: 'Title cannot be empty' });
      }
      updates.title = trimString(body.title).slice(0, 200);
    }

    if (body.description !== undefined) {
      if (isMissing(body.description)) {
        return res.status(400).json({ message: 'Description cannot be empty' });
      }
      updates.description = trimString(body.description).slice(0, 2000);
    }

    if (body.genreIds !== undefined) {
      if (!Array.isArray(body.genreIds) || body.genreIds.length === 0) {
        return res.status(400).json({ message: 'Select at least one genre' });
      }
      const cleanGenreIds = [];
      for (const gid of body.genreIds) {
        const parsedGid = parsePositiveInt(gid, 'Genre ID');
        if (!parsedGid.valid) {
          return res.status(400).json({ message: parsedGid.message });
        }
        const genreExists = await recordExistsByNumericId('genres', 'genreId', parsedGid.value);
        if (!genreExists) {
          return res.status(400).json({ message: `Genre with genreId ${parsedGid.value} does not exist` });
        }
        if (!cleanGenreIds.includes(parsedGid.value)) {
          cleanGenreIds.push(parsedGid.value);
        }
      }
      updates.genreIds = cleanGenreIds;
      updates.genreId = cleanGenreIds[0];
    } else if (body.genreId !== undefined) {
      const parsedGenreId = parsePositiveInt(body.genreId, 'Genre ID');
      if (!parsedGenreId.valid) {
        return res.status(400).json({ message: parsedGenreId.message });
      }
      const genreExists = await recordExistsByNumericId('genres', 'genreId', parsedGenreId.value);
      if (!genreExists) {
        return res.status(400).json({ message: `Genre with genreId ${parsedGenreId.value} does not exist` });
      }
      updates.genreId = parsedGenreId.value;
    }

    if (body.directorId !== undefined) {
      const parsedDirectorId = parsePositiveInt(body.directorId, 'Director ID');
      if (!parsedDirectorId.valid) {
        return res.status(400).json({ message: parsedDirectorId.message });
      }
      const directorExists = await recordExistsByNumericId('directors', 'directorId', parsedDirectorId.value);
      if (!directorExists) {
        return res.status(400).json({ message: `Director with directorId ${parsedDirectorId.value} does not exist` });
      }
      updates.directorId = parsedDirectorId.value;
    }

    if (body.releaseYear !== undefined) {
      const parsedYear = parseOptionalNumber(body.releaseYear, 'Release year', {
        min: 1888,
        max: 2100,
        integer: true,
      });
      if (!parsedYear.valid) {
        return res.status(400).json({ message: parsedYear.message });
      }
      updates.releaseYear = parsedYear.value;
    }

    if (body.duration !== undefined) {
      const parsedDuration = parseOptionalNumber(body.duration, 'Duration', { min: 1, max: 2000 });
      if (!parsedDuration.valid) {
        return res.status(400).json({ message: parsedDuration.message });
      }
      updates.duration = parsedDuration.value;
    }

    if (body.rating !== undefined) {
      const parsedRating = parseOptionalNumber(body.rating, 'Rating', { min: 0, max: 10 });
      if (!parsedRating.valid) {
        return res.status(400).json({ message: parsedRating.message });
      }
      updates.rating = parsedRating.value;
    }

    if (body.receivedOscar !== undefined) {
      updates.receivedOscar = Boolean(body.receivedOscar);
    }

    if (body.posterURL !== undefined) {
      if (!isSafeUrlOrEmpty(body.posterURL)) {
        return res.status(400).json({ message: 'Poster URL must use http:// or https:// links' });
      }
      updates.posterURL = trimString(body.posterURL).slice(0, 1000);
    }

    if (body.backdropURL !== undefined) {
      if (!isSafeUrlOrEmpty(body.backdropURL)) {
        return res.status(400).json({ message: 'Backdrop URL must use http:// or https:// links' });
      }
      updates.backdropURL =
        trimString(body.backdropURL) === '' ? null : trimString(body.backdropURL).slice(0, 1000);
    }

    if (body.trailerURL !== undefined) {
      if (!isSafeUrlOrEmpty(body.trailerURL)) {
        return res.status(400).json({ message: 'Trailer URL must use http:// or https:// links' });
      }
      updates.trailerURL =
        trimString(body.trailerURL) === '' ? null : trimString(body.trailerURL).slice(0, 1000);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Please provide valid movie fields to update' });
    }

    await movieRef.set(updates, { merge: true });
    res.status(200).json({
      message: 'Movie updated successfully',
      movie: { id: movieSnap.id, ...movieSnap.data(), ...updates },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating movie', error: error.message });
  }
};

const deleteMovie = async (req, res) => {
  try {
    const movieSnap = await resolveDocumentByIdentifier('movies', 'movieId', req.params.id);
    if (!movieSnap) return res.status(404).json({ message: 'Movie not found' });

    const movieRef = movieSnap.ref;
    const deletedMovie = { id: movieSnap.id, ...movieSnap.data() };
    if (deletedMovie.userId && deletedMovie.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can delete this movie',
      });
    }

    const { movieActorRefs, reviewRefs } = await findMovieDependencies(deletedMovie.movieId);

    const allRefsToDelete = [movieRef, ...movieActorRefs, ...reviewRefs];
    for (let i = 0; i < allRefsToDelete.length; i += 450) {
      const batch = db.batch();
      const chunk = allRefsToDelete.slice(i, i + 450);
      chunk.forEach((ref) => batch.delete(ref));
      await batch.commit();
    }

    res.status(200).json({
      message: `Movie deleted successfully (${movieActorRefs.length} movieActor(s) and ${reviewRefs.length} review(s) removed)`,
      movie: deletedMovie,
      removedMovieActors: movieActorRefs.length,
      removedReviews: reviewRefs.length,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting movie', error: error.message });
  }
};

module.exports = { getAllMovies, getMovieById, createMovie, updateMovie, deleteMovie };
