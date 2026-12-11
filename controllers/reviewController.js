const db = require('../configuration/firebaseConfig');
const {
  isMissing,
  trimString,
  parsePositiveInt,
  parseOptionalNumber,
  isNumericIdUnique,
  recordExistsByNumericId,
  resolveDocumentByIdentifier,
  filterAndPaginateDocuments,
} = require('../utils/validators');

const getAllReviews = async (req, res) => {
  try {
    const snapshot = await db.collection('reviews').get();
    const result = filterAndPaginateDocuments(snapshot, req.query, {
      numericFields: ['reviewId', 'movieId', 'rating'],
      searchFields: ['reviewerName', 'comment', 'reviewDate'],
    });
    res.status(200).json(result.records);
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving reviews', error: error.message });
  }
};

const getReviewById = async (req, res) => {
  try {
    const review = await resolveDocumentByIdentifier('reviews', 'reviewId', req.params.id);
    if (!review) return res.status(404).json({ message: 'Review not found' });
    res.status(200).json({ id: review.id, ...review.data() });
  } catch (error) {
    res.status(500).json({ message: 'Error retrieving review', error: error.message });
  }
};

const createReview = async (req, res) => {
  try {
    const { reviewId, movieId, reviewerName, rating, comment, reviewDate } = req.body || {};

    const parsedReviewId = parsePositiveInt(reviewId, 'Review ID');
    if (!parsedReviewId.valid) {
      return res.status(400).json({ message: parsedReviewId.message });
    }

    const parsedMovieId = parsePositiveInt(movieId, 'Movie ID');
    if (!parsedMovieId.valid) {
      return res.status(400).json({ message: parsedMovieId.message });
    }

    if (isMissing(reviewerName)) {
      return res.status(400).json({ message: 'Reviewer name is required' });
    }

    const parsedRating = parseOptionalNumber(rating, 'Rating', { min: 0, max: 10 });
    if (!parsedRating.valid) {
      return res.status(400).json({ message: parsedRating.message });
    }

    const isUnique = await isNumericIdUnique('reviews', 'reviewId', parsedReviewId.value);
    if (!isUnique) {
      return res.status(409).json({ message: `Review ID ${parsedReviewId.value} is already in use` });
    }

    const movieExists = await recordExistsByNumericId('movies', 'movieId', parsedMovieId.value);
    if (!movieExists) {
      return res.status(400).json({ message: `Movie with movieId ${parsedMovieId.value} does not exist` });
    }

    const reviewData = {
      reviewId: parsedReviewId.value,
      movieId: parsedMovieId.value,
      reviewerName: trimString(reviewerName).slice(0, 120),
      rating: parsedRating.value,
      comment: trimString(comment).slice(0, 2000),
      reviewDate: trimString(reviewDate).slice(0, 50),
      userId: req.user.uid,
    };

    const docRef = await db.collection('reviews').add(reviewData);
    res.status(201).json({
      message: 'Review created successfully',
      review: { id: docRef.id, ...reviewData },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error creating review', error: error.message });
  }
};

const updateReview = async (req, res) => {
  try {
    const reviewSnap = await resolveDocumentByIdentifier('reviews', 'reviewId', req.params.id);
    if (!reviewSnap) return res.status(404).json({ message: 'Review not found' });

    const reviewRef = reviewSnap.ref;
    const existingReview = reviewSnap.data();
    if (existingReview.userId && existingReview.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can update this review',
      });
    }

    if (!req.body || Object.keys(req.body).length === 0) {
      return res.status(400).json({ message: 'Please provide review information to update' });
    }

    const updates = {};
    const body = req.body;

    if (body.reviewId !== undefined) {
      const parsedReviewId = parsePositiveInt(body.reviewId, 'Review ID');
      if (!parsedReviewId.valid) {
        return res.status(400).json({ message: parsedReviewId.message });
      }
      const isUnique = await isNumericIdUnique(
        'reviews',
        'reviewId',
        parsedReviewId.value,
        reviewSnap.id
      );
      if (!isUnique) {
        return res.status(409).json({ message: `Review ID ${parsedReviewId.value} is already in use` });
      }
      updates.reviewId = parsedReviewId.value;
    }

    if (body.movieId !== undefined) {
      const parsedMovieId = parsePositiveInt(body.movieId, 'Movie ID');
      if (!parsedMovieId.valid) {
        return res.status(400).json({ message: parsedMovieId.message });
      }
      const movieExists = await recordExistsByNumericId('movies', 'movieId', parsedMovieId.value);
      if (!movieExists) {
        return res.status(400).json({ message: `Movie with movieId ${parsedMovieId.value} does not exist` });
      }
      updates.movieId = parsedMovieId.value;
    }

    if (body.reviewerName !== undefined) {
      if (isMissing(body.reviewerName)) {
        return res.status(400).json({ message: 'Reviewer name cannot be empty' });
      }
      updates.reviewerName = trimString(body.reviewerName).slice(0, 120);
    }

    if (body.rating !== undefined) {
      const parsedRating = parseOptionalNumber(body.rating, 'Rating', { min: 0, max: 10 });
      if (!parsedRating.valid) {
        return res.status(400).json({ message: parsedRating.message });
      }
      updates.rating = parsedRating.value;
    }

    if (body.comment !== undefined) {
      updates.comment = trimString(body.comment).slice(0, 2000);
    }

    if (body.reviewDate !== undefined) {
      updates.reviewDate = trimString(body.reviewDate).slice(0, 50);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'Please provide valid review fields to update' });
    }

    await reviewRef.set(updates, { merge: true });
    res.status(200).json({
      message: 'Review updated successfully',
      review: { id: reviewSnap.id, ...reviewSnap.data(), ...updates },
    });
  } catch (error) {
    res.status(500).json({ message: 'Error updating review', error: error.message });
  }
};

const deleteReview = async (req, res) => {
  try {
    const reviewSnap = await resolveDocumentByIdentifier('reviews', 'reviewId', req.params.id);
    if (!reviewSnap) return res.status(404).json({ message: 'Review not found' });

    const reviewRef = reviewSnap.ref;
    const deletedReview = { id: reviewSnap.id, ...reviewSnap.data() };
    if (deletedReview.userId && deletedReview.userId !== req.user.uid) {
      return res.status(403).json({
        message: 'Forbidden: only the record owner can delete this review',
      });
    }

    await reviewRef.delete();
    res.status(200).json({ message: 'Review deleted successfully', review: deletedReview });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting review', error: error.message });
  }
};

module.exports = { getAllReviews, getReviewById, createReview, updateReview, deleteReview };
