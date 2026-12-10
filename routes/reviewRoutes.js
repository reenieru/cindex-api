const express = require('express');
const router = express.Router();
const { requireAuth } = require('../utils/validators');

const {
  getAllReviews,
  getReviewById,
  createReview,
  updateReview,
  deleteReview,
} = require('../controllers/reviewController');

// GET - Retrieve all reviews
router.get('/', getAllReviews);

// GET - Retrieve a review by numeric reviewId or Firestore document ID
router.get('/:id', getReviewById);

// POST - Create a new review
router.post('/', requireAuth, createReview);

// PUT - Update a review by numeric reviewId or Firestore document ID
router.put('/:id', requireAuth, updateReview);

// PATCH - Partially update a review by numeric reviewId or Firestore document ID
router.patch('/:id', requireAuth, updateReview);

// DELETE - Delete a review by numeric reviewId or Firestore document ID
router.delete('/:id', requireAuth, deleteReview);

module.exports = router;
