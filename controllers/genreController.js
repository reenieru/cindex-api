const db = require('../configuration/firebaseConfig');
const {
  isMissing,
  trimString,
  parsePositiveInt,
  isNumericIdUnique,
  findMoviesByGenreId,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
} = require('../utils/validators');

const getAllGenres = async (req, res) => {
  try {
    const snapshot = await db.collection('genres').get();
    const result = filterAndPaginateDocuments(snapshot, req.query, {
      numericFields: ['genreId'],
      searchFields: ['genreName', 'description'],
    });
    res.status(200).json(result.records);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving genres', error: error.message });
  }
};

const getGenreById = async (req, res) => {
  try {
    const genre = await resolveDocumentByIdentifier('genres', 'genreId', req.params.id);
    if (!genre) return res.status(404).json({ message: 'Genre not found' });
    res.status(200).json({ id: genre.id, ...genre.data() });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving genre', error: error.message });
  }
};

const createGenre = async (req, res) => {
  try {
    const { genreId, genreName, description } = req.body || {};

    const parsedGenreId = parsePositiveInt(genreId, 'Genre ID');
    if (!parsedGenreId.valid) {
      return res.status(400).json({ message: parsedGenreId.message });
    }

    if (isMissing(genreName)) {
      return res.status(400).json({ message: 'Genre ID and genre name are required' });
    }

    const isUnique = await isNumericIdUnique('genres', 'genreId', parsedGenreId.value);
    if (!isUnique) {
      return res.status(409).json({ message: `Genre ID ${parsedGenreId.value} is already in use` });
    }

    const genreData = {
      genreId: parsedGenreId.value,
      genreName: trimString(genreName).slice(0, 100),
      description: trimString(description).slice(0, 1000),
      userId: req.user.uid,
    };

    const docRef = await db.collection('genres').add(genreData);
    res.status(201).json({
      message: 'Genre created successfully',
      genre: { id: docRef.id, ...genreData },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating genre', error: error.message });
  }
};

const updateGenre = async (req, res) => {
  try {
    const genreSnap = await resolveDocumentByIdentifier('genres', 'genreId', req.params.id);
    if (!genreSnap) return res.status(404).json({ message: 'Genre not found' });

    const genreRef = genreSnap.ref;
    const existingGenre = genreSnap.data();
    if (existingGenre.userId && existingGenre.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can update this genre',
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Please provide genre information to update' });
    }

    const updates = {};
    const body = req.body;

    if (body.genreId !== undefined) {
      const parsedGenreId = parsePositiveInt(body.genreId, 'Genre ID');
      if (!parsedGenreId.valid) {
        return res.status(400).json({ message: parsedGenreId.message });
      }
      const isUnique = await isNumericIdUnique(
        'genres',
        'genreId',
        parsedGenreId.value,
        genreSnap.id
      );
      if (!isUnique) {
        return res.status(409).json({ message: `Genre ID ${parsedGenreId.value} is already in use` });
      }
      updates.genreId = parsedGenreId.value;
    }

    if (body.genreName !== undefined) {
      if (isMissing(body.genreName)) {
        return res.status(400).json({ message: 'Genre name cannot be empty' });
      }
      updates.genreName = trimString(body.genreName).slice(0, 100);
    }

    if (body.description !== undefined) {
      updates.description = trimString(body.description).slice(0, 1000);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Please provide valid genre fields to update' });
    }

    await genreRef.set(updates, { merge: true });
    res.status(200).json({
      message: 'Genre updated successfully',
      genre: { id: genreSnap.id, ...genreSnap.data(), ...updates },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating genre', error: error.message });
  }
};

const deleteGenre = async (req, res) => {
  try {
    const genreSnap = await resolveDocumentByIdentifier('genres', 'genreId', req.params.id);
    if (!genreSnap) return res.status(404).json({ message: 'Genre not found' });

    const genreRef = genreSnap.ref;
    const deletedGenre = { id: genreSnap.id, ...genreSnap.data() };
    if (deletedGenre.userId && deletedGenre.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can delete this genre',
      });
    }

    const referencingMovies = await findMoviesByGenreId(deletedGenre.genreId);
    if (referencingMovies.length > 0) {
      return res.status(409).json({
        message: `Cannot delete genre ID ${deletedGenre.genreId}: referenced by ${referencingMovies.length} movie(s) (${referencingMovies.map((m) => m.title).join(', ')}). Remove or reassign those movies first.`,
      });
    }

    await genreRef.delete();
    res.status(200).json({ message: 'Genre deleted successfully', genre: deletedGenre });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting genre', error: error.message });
  }
};

module.exports = { getAllGenres, getGenreById, createGenre, updateGenre, deleteGenre };
