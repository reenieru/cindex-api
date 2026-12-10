const express = require('express');
const router = express.Router();
const { requireAuth } = require('../utils/validators');

const {
  getAllActors,
  getActorById,
  createActor,
  updateActor,
  deleteActor,
} = require('../controllers/actorController');

// GET - Retrieve all actors
router.get('/', getAllActors);

// GET - Retrieve an actor by numeric actorId or Firestore document ID
router.get('/:id', getActorById);

// POST - Create a new actor
router.post('/', requireAuth, createActor);

// PUT - Update an actor by numeric actorId or Firestore document ID
router.put('/:id', requireAuth, updateActor);

// PATCH - Partially update an actor by numeric actorId or Firestore document ID
router.patch('/:id', requireAuth, updateActor);

// DELETE - Delete an actor by numeric actorId or Firestore document ID
router.delete('/:id', requireAuth, deleteActor);

module.exports = router;
