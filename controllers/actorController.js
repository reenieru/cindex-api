const db = require('../configuration/firebaseConfig');
const {
  isMissing,
  trimString,
  parsePositiveInt,
  parseOptionalNumber,
  isNumericIdUnique,
  findMovieActorsByActorId,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
} = require('../utils/validators');

const getAllActors = async (req, res) => {
  try {
    const snapshot = await db.collection('actors').get();
    const result = filterAndPaginateDocuments(snapshot, req.query, {
      numericFields: ['actorId', 'birthyear'],
      searchFields: ['firstName', 'lastName', 'nationality'],
    });
    res.status(200).json(result.records);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving actors', error: error.message });
  }
};

const getActorById = async (req, res) => {
  try {
    const actor = await resolveDocumentByIdentifier('actors', 'actorId', req.params.id);
    if (!actor) return res.status(404).json({ message: 'Actor not found' });
    res.status(200).json({ id: actor.id, ...actor.data() });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving actor', error: error.message });
  }
};

const createActor = async (req, res) => {
  try {
    const { actorId, firstName, lastName, nationality, birthyear } = req.body || {};

    const parsedActorId = parsePositiveInt(actorId, 'Actor ID');
    if (!parsedActorId.valid) {
      return res.status(400).json({ message: parsedActorId.message });
    }

    if (isMissing(firstName) || isMissing(lastName)) {
      return res.status(400).json({ message: 'Actor ID, first name, and last name are required' });
    }

    const isUnique = await isNumericIdUnique('actors', 'actorId', parsedActorId.value);
    if (!isUnique) {
      return res.status(409).json({ message: `Actor ID ${parsedActorId.value} is already in use` });
    }

    const parsedBirthyear = parseOptionalNumber(birthyear, 'Birth year', {
      min: 1800,
      max: 2100,
      integer: true,
    });
    if (!parsedBirthyear.valid) {
      return res.status(400).json({ message: parsedBirthyear.message });
    }

    const actorData = {
      actorId: parsedActorId.value,
      firstName: trimString(firstName).slice(0, 100),
      lastName: trimString(lastName).slice(0, 100),
      nationality: trimString(nationality).slice(0, 100),
      birthyear: parsedBirthyear.value,
      userId: req.user.uid,
    };

    const docRef = await db.collection('actors').add(actorData);
    res.status(201).json({
      message: 'Actor created successfully',
      actor: { id: docRef.id, ...actorData },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating actor', error: error.message });
  }
};

const updateActor = async (req, res) => {
  try {
    const actorSnap = await resolveDocumentByIdentifier('actors', 'actorId', req.params.id);
    if (!actorSnap) return res.status(404).json({ message: 'Actor not found' });

    const actorRef = actorSnap.ref;
    const existingActor = actorSnap.data();
    if (existingActor.userId && existingActor.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can update this actor',
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Please provide actor information to update' });
    }

    const updates = {};
    const body = req.body;

    if (body.actorId !== undefined) {
      const parsedActorId = parsePositiveInt(body.actorId, 'Actor ID');
      if (!parsedActorId.valid) {
        return res.status(400).json({ message: parsedActorId.message });
      }
      const isUnique = await isNumericIdUnique(
        'actors',
        'actorId',
        parsedActorId.value,
        actorSnap.id
      );
      if (!isUnique) {
        return res.status(409).json({ message: `Actor ID ${parsedActorId.value} is already in use` });
      }
      updates.actorId = parsedActorId.value;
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
      return res.status(400).json({ message: 'Please provide valid actor fields to update' });
    }

    await actorRef.set(updates, { merge: true });
    res.status(200).json({
      message: 'Actor updated successfully',
      actor: { id: actorSnap.id, ...actorSnap.data(), ...updates },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating actor', error: error.message });
  }
};

const deleteActor = async (req, res) => {
  try {
    const actorSnap = await resolveDocumentByIdentifier('actors', 'actorId', req.params.id);
    if (!actorSnap) return res.status(404).json({ message: 'Actor not found' });

    const actorRef = actorSnap.ref;
    const deletedActor = { id: actorSnap.id, ...actorSnap.data() };
    if (deletedActor.userId && deletedActor.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can delete this actor',
      });
    }

    const referencingCast = await findMovieActorsByActorId(deletedActor.actorId);
    if (referencingCast.length > 0) {
      return res.status(409).json({
        message: `Cannot delete actor ID ${deletedActor.actorId}: referenced by ${referencingCast.length} cast record(s) in movieActors. Remove those cast credits first.`,
      });
    }

    await actorRef.delete();
    res.status(200).json({ message: 'Actor deleted successfully', actor: deletedActor });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting actor', error: error.message });
  }
};

module.exports = { getAllActors, getActorById, createActor, updateActor, deleteActor };
