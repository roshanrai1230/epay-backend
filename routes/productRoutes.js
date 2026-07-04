import express from 'express';
import Product from '../models/Product.js';
import mockProducts from '../data/mockProducts.js';
import { saveBase64Image } from '../utils/fileSaver.js';

const router = express.Router();

// Assign IDs and initial stock attributes to mock products for offline management
mockProducts.forEach((p, idx) => {
  if (!p._id) {
    p._id = idx.toString();
  }
  if (!p.images || p.images.length === 0) {
    p.images = [p.imageUrl];
  }
  if (p.availableStock === undefined) {
    p.availableStock = 10;
  }
  if (p.soldCount === undefined) {
    p.soldCount = 0;
  }
});

// GET /api/products - Get all products with search & category filtering
router.get('/', async (req, res) => {
  try {
    const { q, category } = req.query;

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      let query = {};

      if (category && category !== 'All Categories') {
        query.category = { $regex: new RegExp(category, 'i') };
      }

      if (q) {
        query.$text = { $search: q };
      }

      let products = await Product.find(query);

      if (products.length === 0 && !q && !category) {
        console.log('DB is empty. Seeding with mock products...');
        const cleanProducts = mockProducts.map(({ _id, ...rest }) => /^[0-9a-fA-F]{24}$/.test(_id) ? { _id, ...rest } : rest);
        products = await Product.insertMany(cleanProducts);
      } else if (q && products.length === 0) {
        delete query.$text;
        query.title = { $regex: q, $options: 'i' };
        products = await Product.find(query);
      }

      return res.json(products);
    } else {
      let products = [...mockProducts];

      if (category && category !== 'All Categories') {
        products = products.filter(p => p.category.toLowerCase() === category.toLowerCase());
      }

      if (q) {
        const queryTerms = q.toLowerCase().split(/\s+/);
        products = products.filter(p => {
          const title = p.title.toLowerCase();
          const desc = p.description.toLowerCase();
          return queryTerms.every(term => title.includes(term) || desc.includes(term));
        });
      }

      return res.json(products);
    }
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ message: 'Server Error fetching products', error: error.message });
  }
});

// GET /api/products/categories - Get list of unique categories
router.get('/categories', async (req, res) => {
  try {
    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const categories = await Product.distinct('category');
      return res.json(categories);
    } else {
      const categories = [...new Set(mockProducts.map(p => p.category))];
      return res.json(categories);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error fetching categories', error: error.message });
  }
});

// GET /api/products/:id - Get single product details (BUMPS WATCHERS ON CLICK VIEW)
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = req.app.get('dbConnected');

    if (dbConnected) {
      if (id.match(/^[0-9a-fA-F]{24}$/)) {
        // Increment watchersCount by 1 directly when viewed/fetched by ID
        const product = await Product.findByIdAndUpdate(
          id,
          { $inc: { watchersCount: 1 } },
          { new: true }
        );
        if (product) {
          return res.json(product);
        }
      }
    }

    // In-memory offline fallback: Increment watchersCount on click
    const product = mockProducts.find(p => p._id === id || p.title.replace(/\s+/g, '-').toLowerCase().includes(id.toLowerCase()));
    if (product) {
      product.watchersCount = (product.watchersCount || 0) + 1;
      return res.json(product);
    }

    res.status(404).json({ message: 'Product not found' });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching product details', error: error.message });
  }
});

// POST /api/products - Create/Upload new product (Admin feature)
router.post('/', async (req, res) => {
  try {
    const {
      title,
      description,
      price,
      originalPrice,
      category,
      imageUrl,
      images,
      condition,
      shippingPrice,
      sellerName,
      sellerRating,
      availableStock
    } = req.body;

    if (!title || !description || !price || !category || !imageUrl) {
      return res.status(400).json({ message: 'Title, description, price, category, and image URL are required' });
    }

    const savedMainImgUrl = saveBase64Image(imageUrl, 'product-main');

    let galleryImages = [savedMainImgUrl];
    if (Array.isArray(images) && images.length > 0) {
      galleryImages = images.map((img, i) => saveBase64Image(img, `product-gal-${i}`));
    }

    const productData = {
      title,
      description,
      price: Number(price),
      originalPrice: originalPrice ? Number(originalPrice) : undefined,
      category,
      imageUrl: savedMainImgUrl,
      images: galleryImages,
      condition: condition || 'New',
      shippingPrice: shippingPrice ? Number(shippingPrice) : 0,
      sellerName: sellerName || 'eBay Top Seller',
      sellerRating: sellerRating ? Number(sellerRating) : 99.5,
      rating: 5,
      reviewsCount: 1,
      watchersCount: 0,
      availableStock: availableStock ? Number(availableStock) : 10,
      soldCount: 0
    };

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const newProduct = new Product(productData);
      const saved = await newProduct.save();
      return res.status(201).json(saved);
    } else {
      const localId = Date.now().toString();
      const offlineProduct = { ...productData, _id: localId };
      mockProducts.push(offlineProduct);
      return res.status(201).json(offlineProduct);
    }
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(500).json({ message: 'Error creating product', error: error.message });
  }
});

// POST /api/products/:id/purchase - Decrease stock and increase soldCount on checkout
router.post('/:id/purchase', async (req, res) => {
  try {
    const { id } = req.params;
    const quantity = Number(req.body.quantity) || 1;

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const product = await Product.findById(id);
      if (!product) {
        return res.status(404).json({ message: 'Product not found' });
      }

      if (product.availableStock < quantity) {
        return res.status(400).json({ message: `Insufficient stock! Only ${product.availableStock} items left.` });
      }

      product.availableStock -= quantity;
      product.soldCount += quantity;
      const updated = await product.save();
      return res.json(updated);
    } else {
      const product = mockProducts.find(p => p._id === id);
      if (!product) {
        return res.status(404).json({ message: 'Product not found' });
      }

      if (product.availableStock < quantity) {
        return res.status(400).json({ message: `Insufficient stock! Only ${product.availableStock} items left.` });
      }

      product.availableStock -= quantity;
      product.soldCount = (product.soldCount || 0) + quantity;
      return res.json(product);
    }
  } catch (error) {
    console.error('Error processing purchase:', error);
    res.status(500).json({ message: 'Error processing purchase', error: error.message });
  }
});

// DELETE /api/products/:id - Delete product (Admin feature)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = req.app.get('dbConnected');

    if (dbConnected) {
      const deleted = await Product.findByIdAndDelete(id);
      if (deleted) {
        return res.json({ message: 'Product deleted from database successfully' });
      }
      return res.status(404).json({ message: 'Product not found in database' });
    } else {
      const index = mockProducts.findIndex(p => p._id === id);
      if (index !== -1) {
        mockProducts.splice(index, 1);
        return res.json({ message: 'Product deleted from local memory successfully' });
      }
      return res.status(404).json({ message: 'Product not found in local memory' });
    }
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ message: 'Error deleting product', error: error.message });
  }
});

// POST /api/products/seed - Explicitly seed MongoDB
router.post('/seed', async (req, res) => {
  try {
    const dbConnected = req.app.get('dbConnected');
    if (!dbConnected) {
      return res.status(400).json({ message: 'MongoDB is not connected. Seed requires active MongoDB database.' });
    }

    await Product.deleteMany({});
    const cleanProducts = mockProducts.map(({ _id, ...rest }) => /^[0-9a-fA-F]{24}$/.test(_id) ? { _id, ...rest } : rest);
    const seeded = await Product.insertMany(cleanProducts);
    res.json({ message: 'Seeded products successfully!', count: seeded.length });
  } catch (error) {
    res.status(500).json({ message: 'Error seeding database', error: error.message });
  }
});

export default router;
