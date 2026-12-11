const db = require('../configuration/firebaseConfig');
const {
  isMissing,
  trimString,
  parsePositiveInt,
  parseOptionalNumber,
  isNumericIdUnique,
  findMoviesByDirectorId,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
} = require('../utils/validators');

const getAllDirectors = async (req, res) => {
  try {
    const snapshot = await db.collection('directors').get();
    const result = filterAndPaginateDocuments(snapshot, req.query, {
      numericFields: ['directorId', 'birthyear'],
      searchFields: ['firstName', 'lastName', 'nationality'],
    });
    res.status(200).json(result.records);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving directors', error: error.message });
  }
};

const getDirectorById = async (req, res) => {
  try {
    const director = await resolveDocumentByIdentifier('directors', 'directorId', req.params.id);
    if (!director) return res.status(404).json({ message: 'Director not found' });
    res.status(200).json({ id: director.id, ...director.data() });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving director', error: error.message });
  }
};

const createDirector = async (req, res) => {
  try {
    const { directorId, firstName, lastName, nationality, birthyear } = req.body || {};

    const parsedDirectorId = parsePositiveInt(directorId, 'Director ID');
    if (!parsedDirectorId.valid) {
      return res.status(400).json({ message: parsedDirectorId.message });
    }

    if (isMissing(firstName) || isMissing(lastName)) {
      return res.status(400).json({ message: 'Director ID, first name, and last name are required' });
    }

    const isUnique = await isNumericIdUnique('directors', 'directorId', parsedDirectorId.value);
    if (!isUnique) {
      return res.status(409).json({ message: `Director ID ${parsedDirectorId.value} is already in use` });
    }

    const parsedBirthyear = parseOptionalNumber(birthyear, 'Birth year', {
      min: 1800,
      max: 2100,
      integer: true,
    });
    if (!parsedBirthyear.valid) {
      return res.status(400).json({ message: parsedBirthyear.message });
    }

    const directorData = {
      directorId: parsedDirectorId.value,
      firstName: trimString(firstName).slice(0, 100),
      lastName: trimString(lastName).slice(0, 100),
      nationality: trimString(nationality).slice(0, 100),
      birthyear: parsedBirthyear.value,
      userId: req.user.uid,
    };

    const docRef = await db.collection('directors').add(directorData);
    res.status(201).json({
      message: 'Director created successfully',
      director: { id: docRef.id, ...directorData },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating director', error: error.message });
  }
};

const updateDirector = async (req, res) => {
  try {
    const directorSnap = await resolveDocumentByIdentifier('directors', 'directorId', req.params.id);
    if (!directorSnap) return res.status(404).json({ message: 'Director not found' });

    const directorRef = directorSnap.ref;
    const existingDirector = directorSnap.data();
    if (existingDirector.userId && existingDirector.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can update this director',
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Please provide director information to update' });
    }

    const updates = {};
    const body = req.body;

    if (body.directorId !== undefined) {
      const parsedDirectorId = parsePositiveInt(body.directorId, 'Director ID');
      if (!parsedDirectorId.valid) {
        return res.status(400).json({ message: parsedDirectorId.message });
      }
      const isUnique = await isNumericIdUnique(
        'directors',
        'directorId',
        parsedDirectorId.value,
        directorSnap.id
      );
      if (!isUnique) {
        return res.status(409).json({ message: `Director ID ${parsedDirectorId.value} is already in use` });
      }
      updates.directorId = parsedDirectorId.value;
    }

    if (body.firstName !== undefined) {
      if (isMissing(body.firstName)) {
        return res.status(400).json({ message: 'First name cannot be empty' });
      }
      updates.firstName = trimString(body.firstName).slice(0, 100);
    }

    if (body.lastName !== undefined) {
      if (isMissing(body.lastName)) {
        return res.status(400).json({ message: 'Last name cannot be empty' });
      }
      updates.lastName = trimString(body.lastName).slice(0, 100);
    }

    if (body.nationality !== undefined) {
      updates.nationality = trimString(body.nationality).slice(0, 100);
    }

    if (body.birthyear !== undefined) {
      const parsedBirthyear = parseOptionalNumber(body.birthyear, 'Birth year', {
        min: 1800,
        max: 2100,
        integer: true,
      });
      if (!parsedBirthyear.valid) {
        return res.status(400).json({ message: parsedBirthyear.message });
      }
      updates.birthyear = parsedBirthyear.value;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Please provide valid director fields to update' });
    }

    await directorRef.set(updates, { merge: true });
    res.status(200).json({
      message: 'Director updated successfully',
      director: { id: directorSnap.id, ...directorSnap.data(), ...updates },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating director', error: error.message });
  }
};

const deleteDirector = async (req, res) => {
  try {
    const directorSnap = await resolveDocumentByIdentifier('directors', 'directorId', req.params.id);
    if (!directorSnap) return res.status(404).json({ message: 'Director not found' });

    const directorRef = directorSnap.ref;
    const deletedDirector = { id: directorSnap.id, ...directorSnap.data() };
    if (deletedDirector.userId && deletedDirector.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can delete this director',
      });
    }

    const referencingMovies = await findMoviesByDirectorId(deletedDirector.directorId);
    if (referencingMovies.length > 0) {
      return res.status(409).json({
        message: `Cannot delete director ID ${deletedDirector.directorId}: referenced by ${referencingMovies.length} movie(s) (${referencingMovies.map((m) => m.title).join(', ')}). Remove or reassign those movies first.`,
      });
    }

    await directorRef.delete();
    res.status(200).json({ message: 'Director deleted successfully', director: deletedDirector });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting director', error: error.message });
  }
};

module.exports = {
  getAllDirectors,
  getDirectorById,
  createDirector,
  updateDirector,
  deleteDirector,
};
