const db = require('../configuration/firebaseConfig');
const {
  trimString,
  parsePositiveInt,
  isNumericIdUnique,
  recordExistsByNumericId,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
} = require('../utils/validators');

const getAllMovieActors = async (req, res) => {
  try {
    const snapshot = await db.collection('movieActors').get();
    const result = filterAndPaginateDocuments(snapshot, req.query, {
      numericFields: ['movieActorId', 'movieId', 'actorId'],
      searchFields: ['characterName'],
    });
    res.status(200).json(result.records);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving movieActors', error: error.message });
  }
};

const getMovieActorById = async (req, res) => {
  try {
    const movieActor = await resolveDocumentByIdentifier('movieActors', 'movieActorId', req.params.id);
    if (!movieActor) return res.status(404).json({ message: 'MovieActor not found' });
    res.status(200).json({ id: movieActor.id, ...movieActor.data() });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving movieActor', error: error.message });
  }
};

const createMovieActor = async (req, res) => {
  try {
    const { movieActorId, movieId, actorId, characterName } = req.body || {};

    const parsedMovieActorId = parsePositiveInt(movieActorId, 'MovieActor ID');
    if (!parsedMovieActorId.valid) {
      return res.status(400).json({ message: parsedMovieActorId.message });
    }

    const parsedMovieId = parsePositiveInt(movieId, 'Movie ID');
    if (!parsedMovieId.valid) {
      return res.status(400).json({ message: parsedMovieId.message });
    }

    const parsedActorId = parsePositiveInt(actorId, 'Actor ID');
    if (!parsedActorId.valid) {
      return res.status(400).json({ message: parsedActorId.message });
    }

    const isUnique = await isNumericIdUnique(
      'movieActors',
      'movieActorId',
      parsedMovieActorId.value
    );
    if (!isUnique) {
      return res.status(409).json({
        message: `MovieActor ID ${parsedMovieActorId.value} is already in use`,
      });
    }

    const [movieExists, actorExists] = await Promise.all([
      recordExistsByNumericId('movies', 'movieId', parsedMovieId.value),
      recordExistsByNumericId('actors', 'actorId', parsedActorId.value),
    ]);

    if (!movieExists) {
      return res.status(400).json({
        message: `Movie with movieId ${parsedMovieId.value} does not exist`,
      });
    }

    if (!actorExists) {
      return res.status(400).json({
        message: `Actor with actorId ${parsedActorId.value} does not exist`,
      });
    }

    const movieActorData = {
      movieActorId: parsedMovieActorId.value,
      movieId: parsedMovieId.value,
      actorId: parsedActorId.value,
      characterName: trimString(characterName).slice(0, 150),
      userId: req.user.uid,
    };

    const docRef = await db.collection('movieActors').add(movieActorData);
    res.status(201).json({
      message: 'MovieActor created successfully',
      movieActor: { id: docRef.id, ...movieActorData },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating movieActor', error: error.message });
  }
};

const updateMovieActor = async (req, res) => {
  try {
    const movieActorSnap = await resolveDocumentByIdentifier('movieActors', 'movieActorId', req.params.id);
    if (!movieActorSnap) return res.status(404).json({ message: 'MovieActor not found' });

    const movieActorRef = movieActorSnap.ref;
    const existingMovieActor = movieActorSnap.data();
    if (existingMovieActor.userId && existingMovieActor.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can update this cast credit',
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Please provide movieActor information to update' });
    }

    const updates = {};
    const body = req.body;

    if (body.movieActorId !== undefined) {
      const parsedMovieActorId = parsePositiveInt(body.movieActorId, 'MovieActor ID');
      if (!parsedMovieActorId.valid) {
        return res.status(400).json({ message: parsedMovieActorId.message });
      }
      const isUnique = await isNumericIdUnique(
        'movieActors',
        'movieActorId',
        parsedMovieActorId.value,
        movieActorSnap.id
      );
      if (!isUnique) {
        return res.status(409).json({
          message: `MovieActor ID ${parsedMovieActorId.value} is already in use`,
        });
      }
      updates.movieActorId = parsedMovieActorId.value;
    }

    if (body.movieId !== undefined) {
      const parsedMovieId = parsePositiveInt(body.movieId, 'Movie ID');
      if (!parsedMovieId.valid) {
        return res.status(400).json({ message: parsedMovieId.message });
      }
      const movieExists = await recordExistsByNumericId('movies', 'movieId', parsedMovieId.value);
      if (!movieExists) {
        return res.status(400).json({
          message: `Movie with movieId ${parsedMovieId.value} does not exist`,
        });
      }
      updates.movieId = parsedMovieId.value;
    }

    if (body.actorId !== undefined) {
      const parsedActorId = parsePositiveInt(body.actorId, 'Actor ID');
      if (!parsedActorId.valid) {
        return res.status(400).json({ message: parsedActorId.message });
      }
      const actorExists = await recordExistsByNumericId('actors', 'actorId', parsedActorId.value);
      if (!actorExists) {
        return res.status(400).json({
          message: `Actor with actorId ${parsedActorId.value} does not exist`,
        });
      }
      updates.actorId = parsedActorId.value;
    }

    if (body.characterName !== undefined) {
      updates.characterName = trimString(body.characterName).slice(0, 150);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Please provide valid movieActor fields to update' });
    }

    await movieActorRef.set(updates, { merge: true });
    res.status(200).json({
      message: 'MovieActor updated successfully',
      movieActor: { id: movieActorSnap.id, ...movieActorSnap.data(), ...updates },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating movieActor', error: error.message });
  }
};

const deleteMovieActor = async (req, res) => {
  try {
    const movieActorSnap = await resolveDocumentByIdentifier('movieActors', 'movieActorId', req.params.id);
    if (!movieActorSnap) return res.status(404).json({ message: 'MovieActor not found' });

    const movieActorRef = movieActorSnap.ref;
    const deletedMovieActor = { id: movieActorSnap.id, ...movieActorSnap.data() };
    if (deletedMovieActor.userId && deletedMovieActor.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can delete this cast credit',
      });
    }

    await movieActorRef.delete();
    res.status(200).json({
      message: 'MovieActor deleted successfully',
      movieActor: deletedMovieActor,
    });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting movieActor', error: error.message });
  }
};

module.exports = {
  getAllMovieActors,
  getMovieActorById,
  createMovieActor,
  updateMovieActor,
  deleteMovieActor,
};
