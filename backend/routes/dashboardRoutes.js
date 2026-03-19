const express = require('express');
const { getOverview, getEmotionHistory } = require('../controllers/dashboardController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/overview', getOverview);
router.get('/emotions', getEmotionHistory);

module.exports = router;
