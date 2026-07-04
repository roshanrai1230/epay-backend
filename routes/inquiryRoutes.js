import express from 'express';
import Inquiry from '../models/Inquiry.js';

const router = express.Router();

// Mock initial inquiries for offline mode
const mockInquiries = [
  {
    name: "Rahul Kumar",
    email: "rahul.k@example.com",
    subject: "Delivery Delayed on Order",
    message: "Hi, I purchased the Nike Air Max 90 shoes two days ago, but the tracking number isn't updating yet. Could you check if it has been shipped? Thank you.",
    createdAt: new Date(Date.now() - 4 * 3600000)
  },
  {
    name: "Priya Sharma",
    email: "priya.s@example.com",
    subject: "Warranty Registration Details",
    message: "Hello! I bought the Certified Refurbished Dyson V15 vacuum cleaner. Does the 2-year warranty auto-register or do I need to fill out a separate form? Please guide.",
    createdAt: new Date(Date.now() - 12 * 3600000)
  }
];

// In-memory offline cache
let localInquiries = mockInquiries.map((inq, idx) => ({
  ...inq,
  _id: idx.toString()
}));

// GET /api/inquiries - List all inquiries
router.get('/', async (req, res) => {
  try {
    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      let inquiries = await Inquiry.find({}).sort({ createdAt: -1 });
      if (inquiries.length === 0) {
        console.log('Inquiry table is empty. Pre-seeding defaults...');
        inquiries = await Inquiry.insertMany(mockInquiries);
      }
      return res.json(inquiries);
    } else {
      // Offline fallback sorted desc
      const sorted = [...localInquiries].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      return res.json(sorted);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error fetching inquiries', error: error.message });
  }
});

// POST /api/inquiries - Create new inquiry
router.post('/', async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    
    if (!name || !email || !subject || !message) {
      return res.status(400).json({ message: 'Name, Email, Subject, and Message are required' });
    }

    const inquiryData = { name, email, subject, message };

    const dbConnected = req.app.get('dbConnected');
    if (dbConnected) {
      const newInquiry = new Inquiry(inquiryData);
      const saved = await newInquiry.save();
      return res.status(201).json(saved);
    } else {
      // Offline fallback: Push to local memory array
      const offlineInq = {
        ...inquiryData,
        _id: Date.now().toString(),
        createdAt: new Date()
      };
      localInquiries.push(offlineInq);
      return res.status(201).json(offlineInq);
    }
  } catch (error) {
    res.status(500).json({ message: 'Error submitting inquiry', error: error.message });
  }
});

// DELETE /api/inquiries/:id - Remove/resolve inquiry
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const dbConnected = req.app.get('dbConnected');

    if (dbConnected) {
      const deleted = await Inquiry.findByIdAndDelete(id);
      if (deleted) {
        return res.json({ message: 'Inquiry resolved and deleted successfully' });
      }
      return res.status(404).json({ message: 'Inquiry not found in database' });
    } else {
      // Offline array slice
      const index = localInquiries.findIndex(i => i._id === id);
      if (index !== -1) {
        localInquiries.splice(index, 1);
        return res.json({ message: 'Inquiry resolved and deleted from memory' });
      }
      return res.status(404).json({ message: 'Inquiry not found in memory' });
    }
  } catch (error) {
    res.status(500).json({ message: 'Error deleting inquiry', error: error.message });
  }
});

export default router;
export { mockInquiries };
