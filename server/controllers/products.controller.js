import {
  createProduct,
  getProductById,
  listProducts,
} from '../services/products.service.js';

export async function createProductHandler(req, res) {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body.description === 'string' ? req.body.description.trim() : '';
    
    // If a file was uploaded, use its path. Otherwise fallback to image_url in body.
    let imageUrl = typeof req.body.image_url === 'string' ? req.body.image_url.trim() : null;
    if (req.file) {
      imageUrl = `/uploads/products/${req.file.filename}`;
    }

    const price = Number.parseFloat(req.body.price);
    const category = typeof req.body.category === 'string' ? req.body.category.trim() : 'Other';

    if (!title || title.length < 2 || title.length > 200) {
      return res.status(400).json({ error: 'Title must be between 2 and 200 characters.' });
    }
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'Price must be a positive number.' });
    }

    const productId = await createProduct({
      user_id: req.user.id,
      title,
      description: description || null,
      price,
      image_url: imageUrl || null,
      category,
    });

    return res.status(201).json({
      message: 'Product created successfully.',
      id: productId,
    });
  } catch (error) {
    return res.status(500).json({ error: 'Failed to create product.' });
  }
}

export async function getProductsHandler(_req, res) {
  try {
    const products = await listProducts();
    return res.json(products);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch products.' });
  }
}

export async function getProductDetailsHandler(req, res) {
  try {
    const productId = Number.parseInt(req.params.id, 10);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Product id must be a positive integer.' });
    }

    const product = await getProductById(productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    return res.json(product);
  } catch (error) {
    return res.status(500).json({ error: 'Failed to fetch product details.' });
  }
}
