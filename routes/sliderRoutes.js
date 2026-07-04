import express from 'express';
import Slider from '../models/Slider.js';
import { saveBase64Image } from '../utils/fileSaver.js';

const router = express.Router();

// Mock fallback slider banners list
const mockSliders = [
  {
    title: "Up to 50% off tech refurbished certified",
    subtitle: "Smartphones, laptops, headphones, and more, all backed by a 2-year warranty.",
    badge: "EBAY REFURBISHED",
    imageUrl: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&auto=format&fit=crop",
    btnText: "Shop Refurbished",
    bgColor: "#eaf3ff",
    textColor: "text-slate-900",
    btnColor: "bg-ebay-blue hover:bg-blue-700 text-white",
    badgeColor: "bg-blue-600 text-white"
  },
  {
    title: "Summer sneaker drops are here",
    subtitle: "Save on top brands like Nike, Adidas, Puma, and Jordan. 100% Authenticity Guaranteed.",
    badge: "AUTHENTICITY GUARANTEED",
    imageUrl: "https://images.unsplash.com/photo-1552346154-21d32810aba3?w=600&auto=format&fit=crop",
    btnText: "Shop Sneaker Deals",
    bgColor: "#fff0eb",
    textColor: "text-slate-900",
    btnColor: "bg-ebay-red hover:bg-red-700 text-white",
    badgeColor: "bg-ebay-red text-white"
  },
  {
    title: "Gears, parts, and tools for your ride",
    subtitle: "Find the exact wheels, diagnostic tools, and replacement components for your make and model.",
    badge: "EBAY MOTORS",
    imageUrl: "https://images.unsplash.com/photo-1486006920555-c77dce18193b?w=600&auto=format&fit=crop",
    btnText: "Find Parts",
    bgColor: "#f2f9f5",
    textColor: "text-slate-900",
    btnColor: "bg-ebay-green hover:bg-[#155a30] text-white",
    badgeColor: "bg-ebay-green text-white"
  }
];

// In-memory array for offline mode updates
let localSliders = [...mockSliders];

// GET /api/sliders - List all sliders
router.get('/', async (req, res) => {
  try {
    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      let sliders = await Slider.find({});
      if (sliders.length === 0) {
        console.log('Sliders empty in DB, seeding defaults...');
        sliders = await Slider.insertMany(mockSliders);
      }
      return res.json(sliders);
    } else {
      const mapped = localSliders.map((s, idx) => ({
        ...s,
        _id: s._id || idx.toString()
      }));
      return res.json(mapped);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error fetching sliders', error: error.message });
  }
});

// POST /api/sliders - Create slider - SAVING BASE64 TO DISK
router.post('/', async (req, res) => {
  try {
    const { title, subtitle, badge, imageUrl, btnText, bgColor, textColor, btnColor, badgeColor } = req.body;
    
    if (!title || !subtitle || !imageUrl) {
      return res.status(400).json({ message: 'Title, subtitle, and image URL are required' });
    }

    // Save base64 image data to disk folder
    const savedBannerUrl = saveBase64Image(imageUrl, 'slider');

    const sliderData = {
      title,
      subtitle,
      badge,
      imageUrl: savedBannerUrl,
      btnText,
      bgColor,
      textColor: textColor || 'text-slate-900',
      btnColor: btnColor || 'bg-ebay-blue hover:bg-blue-700 text-white',
      badgeColor: badgeColor || 'bg-ebay-blue text-white'
    };

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const newSlider = new Slider(sliderData);
      const saved = await newSlider.save();
      return res.status(201).json(saved);
    } else {
      const localId = Date.now().toString();
      const offlineSlider = { ...sliderData, _id: localId };
      localSliders.push(offlineSlider);
      return res.status(201).json(offlineSlider);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error creating slider banner', error: error.message });
  }
});

// DELETE /api/sliders/:id - Delete slider banner
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = req.app.get('dbConnected');

    if (dbConnected) {
      const deleted = await Slider.findByIdAndDelete(id);
      if (deleted) {
        return res.json({ message: 'Slider deleted from database successfully' });
      }
      return res.status(404).json({ message: 'Slider not found in database' });
    } else {
      const index = localSliders.findIndex((s, idx) => s._id === id || idx.toString() === id);
      if (index !== -1) {
        localSliders.splice(index, 1);
        return res.json({ message: 'Slider deleted from local memory successfully' });
      }
      return res.status(404).json({ message: 'Slider not found in memory' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error deleting slider banner', error: error.message });
  }
});

export { mockSliders };
export default router;
