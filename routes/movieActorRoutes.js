const express = require('express');
const router = express.Router();
const { requireAuth } = require('../utils/validators');

const {
  getAllMovieActors,
  getMovieActorById,
  createMovieActor,
  updateMovieActor,
  deleteMovieActor,
} = require('../controllers/movieActorController');

// GET - Retrieve all movieActors
router.get('/', getAllMovieActors);

// GET - Retrieve a movieActor by numeric movieActorId or Firestore document ID
router.get('/:id', getMovieActorById);

// POST - Create a new movieActor
router.post('/', requireAuth, createMovieActor);

// PUT - Update a movieActor by numeric movieActorId or Firestore document ID
router.put('/:id', requireAuth, updateMovieActor);

// PATCH - Partially update a movieActor by numeric movieActorId or Firestore document ID
router.patch('/:id', requireAuth, updateMovieActor);

// DELETE - Delete a movieActor by numeric movieActorId or Firestore document ID
router.delete('/:id', requireAuth, deleteMovieActor);

module.exports = router;
