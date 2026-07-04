import express from 'express';
import Brand from '../models/Brand.js';
import { saveBase64Image } from '../utils/fileSaver.js';

const router = express.Router();

const mockBrands = [
  {
    name: "Apple",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg",
    websiteUrl: "https://www.apple.com"
  },
  {
    name: "Samsung",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/2/24/Samsung_Logo.svg",
    websiteUrl: "https://www.samsung.com"
  },
  {
    name: "LG",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/b/bf/LG_logo_%282015%29.svg",
    websiteUrl: "https://www.lg.com"
  },
  {
    name: "Sony",
    logoUrl: "https://upload.wikimedia.org/wikipedia/commons/c/ca/Sony_logo.svg",
    websiteUrl: "https://www.sony.com"
  }
];

// In-memory array for offline mode updates
let localBrands = mockBrands.map((b, idx) => ({
  ...b,
  _id: idx.toString()
}));

// GET /api/brands - Fetch all brands
router.get('/', async (req, res) => {
  try {
    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      let brands = await Brand.find({});
      if (brands.length === 0) {
        console.log('Brands database is empty. Pre-seeding default brands...');
        brands = await Brand.insertMany(mockBrands);
      }
      return res.json(brands);
    } else {
      return res.json(localBrands);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error fetching brands list', error: error.message });
  }
});

// POST /api/brands - Upload new brand - SAVING BASE64 TO DISK
router.post('/', async (req, res) => {
  try {
    const { name, websiteUrl, logoUrl } = req.body;

    if (!name || !websiteUrl || !logoUrl) {
      return res.status(400).json({ message: 'Brand name, website URL, and logo image file are required' });
    }

    // Save base64 image data to disk folder
    const savedLogoUrl = saveBase64Image(logoUrl, 'brand');

    const brandData = { name, websiteUrl, logoUrl: savedLogoUrl };

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const newBrand = new Brand(brandData);
      const saved = await newBrand.save();
      return res.status(201).json(saved);
    } else {
      const localId = Date.now().toString();
      const offlineBrand = { ...brandData, _id: localId };
      localBrands.push(offlineBrand);
      return res.status(201).json(offlineBrand);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error creating brand entry', error: error.message });
  }
});

// DELETE /api/brands/:id - Delete brand
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = req.app.get('dbConnected');

    if (dbConnected) {
      const deleted = await Brand.findByIdAndDelete(id);
      if (deleted) {
        return res.json({ message: 'Brand entry deleted successfully' });
      }
      return res.status(404).json({ message: 'Brand entry not found' });
    } else {
      const index = localBrands.findIndex(b => b._id === id);
      if (index !== -1) {
        localBrands.splice(index, 1);
        return res.json({ message: 'Brand entry deleted from local memory' });
      }
      return res.status(404).json({ message: 'Brand not found in local memory' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error deleting brand entry', error: error.message });
  }
});

export default router;
export { mockBrands };
