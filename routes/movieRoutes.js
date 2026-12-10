const express = require('express');
const router = express.Router();
const { requireAuth } = require('../utils/validators');

const {
  getAllMovies,
  getMovieById,
  createMovie,
  updateMovie,
  deleteMovie,
} = require('../controllers/movieController');

// GET - Retrieve all movies
router.get('/', getAllMovies);

// GET - Retrieve a movie by numeric movieId or Firestore document ID
router.get('/:id', getMovieById);

// POST - Create a new movie
router.post('/', requireAuth, createMovie);

// PUT - Update a movie by numeric movieId or Firestore document ID
router.put('/:id', requireAuth, updateMovie);

// PATCH - Partially update a movie by numeric movieId or Firestore document ID
router.patch('/:id', requireAuth, updateMovie);

// DELETE - Delete a movie by numeric movieId or Firestore document ID
router.delete('/:id', requireAuth, deleteMovie);

module.exports = router;
