import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import productRoutes from './routes/productRoutes.js';
import sliderRoutes, { mockSliders } from './routes/sliderRoutes.js';
import inquiryRoutes, { mockInquiries } from './routes/inquiryRoutes.js';
import brandRoutes, { mockBrands } from './routes/brandRoutes.js';
import orderRoutes, { mockOrders } from './routes/orderRoutes.js';
import mockProducts from './data/mockProducts.js';
import Product from './models/Product.js';
import Slider from './models/Slider.js';
import Inquiry from './models/Inquiry.js';
import Brand from './models/Brand.js';
import Order from './models/Order.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' })); // support large Base64 transfers

// Resolve __dirname under Node ES modules to serve static uploads folder
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Set up MongoDB Connection URI (default to local if not specified)
const mongoURI = process.env.MONGODB_URI || 'mongodb://localhost:27017/ebay-clone';

let dbConnected = false;

try {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(mongoURI, {
    serverSelectionTimeoutMS: 3000 // wait 3 seconds before timing out
  });
  console.log('MongoDB database connected successfully!');
  dbConnected = true;

  // Auto-seed Products if database is empty
  const count = await Product.countDocuments();
  if (count === 0) {
    console.log('Product database is empty. Auto-seeding mock products...');
    const cleanProductsForDb = mockProducts.map(p => {
      const cleanProduct = { ...p };
      if (cleanProduct._id && !/^[0-9a-fA-F]{24}$/.test(cleanProduct._id)) {
        delete cleanProduct._id;
      }
      return cleanProduct;
    });
    await Product.insertMany(cleanProductsForDb);
    console.log('Product database seeded successfully.');
  }

  // Auto-seed Sliders if database is empty
  const sliderCount = await Slider.countDocuments();
  if (sliderCount === 0) {
    console.log('Slider database is empty. Auto-seeding mock sliders...');
    await Slider.insertMany(mockSliders);
    console.log('Slider database seeded successfully.');
  }

  // Auto-seed Inquiries if database is empty
  const inquiryCount = await Inquiry.countDocuments();
  if (inquiryCount === 0) {
    console.log('Inquiry database is empty. Auto-seeding mock inquiries...');
    await Inquiry.insertMany(mockInquiries);
    console.log('Inquiry database seeded successfully.');
  }

  // Auto-seed Brands if database is empty
  const brandCount = await Brand.countDocuments();
  if (brandCount === 0) {
    console.log('Brand database is empty. Auto-seeding mock brands...');
    await Brand.insertMany(mockBrands);
    console.log('Brand database seeded successfully.');
  }

  // Auto-seed Orders if database is empty
  const orderCount = await Order.countDocuments();
  if (orderCount === 0) {
    console.log('Order database is empty. Auto-seeding mock orders...');
    await Order.insertMany(mockOrders);
    console.log('Order database seeded successfully.');
  }
} catch (error) {
  console.warn('\x1b[33m%s\x1b[0m', 'WARNING: MongoDB connection failed.');
  console.warn('\x1b[33m%s\x1b[0m', 'Backend will run in in-memory fallback mode using mock data.');
  console.warn('\x1b[31m%s\x1b[0m', `Error Details: ${error.message}`);
}

// Attach DB connection state to App config
app.set('dbConnected', dbConnected);

// Request Logger
app.use((req, res, next) => {
  console.log(`${req.method} ${req.path}`);
  next();
});

// API Routes
app.use('/api/products', productRoutes);
app.use('/api/sliders', sliderRoutes);
app.use('/api/inquiries', inquiryRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/orders', orderRoutes);

// Root route
app.get('/', (req, res) => {
  res.send('eBay Clone Backend API is running... DB Connection Status: ' + (dbConnected ? 'CONNECTED' : 'OFFLINE (FALLBACK MODE)'));
});

// Start Server
app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  if (!dbConnected) {
    console.log('Running in local mock mode - no MongoDB needed!');
  }
});
