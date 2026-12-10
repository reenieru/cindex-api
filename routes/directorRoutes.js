const express = require('express');
const router = express.Router();
const { requireAuth } = require('../utils/validators');

const {
  getAllDirectors,
  getDirectorById,
  createDirector,
  updateDirector,
  deleteDirector,
} = require('../controllers/directorController');

// GET - Retrieve all directors
router.get('/', getAllDirectors);

// GET - Retrieve a director by numeric directorId or Firestore document ID
router.get('/:id', getDirectorById);

// POST - Create a new director
router.post('/', requireAuth, createDirector);

// PUT - Update a director by numeric directorId or Firestore document ID
router.put('/:id', requireAuth, updateDirector);

// PATCH - Partially update a director by numeric directorId or Firestore document ID
router.patch('/:id', requireAuth, updateDirector);

// DELETE - Delete a director by numeric directorId or Firestore document ID
router.delete('/:id', requireAuth, deleteDirector);

module.exports = router;
