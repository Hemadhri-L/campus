import { Router } from 'express';
import {
  createProductHandler,
  getProductDetailsHandler,
  getProductsHandler,
} from '../../controllers/products.controller.js';
import { authenticateToken } from '../../middleware/authenticateToken.js';

import { upload } from '../../middleware/upload.js';

const router = Router();

router.use(authenticateToken);

router.post('/', upload.single('product_image'), createProductHandler);
router.get('/', getProductsHandler);
router.get('/:id', getProductDetailsHandler);

export default router;
