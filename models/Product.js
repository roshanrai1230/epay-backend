import mongoose from 'mongoose';

const productSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  price: {
    type: Number,
    required: true
  },
  originalPrice: {
    type: Number
  },
  category: {
    type: String,
    required: true,
    index: true
  },
  imageUrl: {
    type: String,
    required: true
  },
  images: {
    type: [String],
    default: []
  },
  condition: {
    type: String,
    enum: ['New', 'Open box', 'Certified Refurbished', 'Used'],
    default: 'New'
  },
  shippingPrice: {
    type: Number,
    default: 0
  },
  sellerName: {
    type: String,
    default: 'eBay Top Seller'
  },
  sellerRating: {
    type: Number,
    default: 99.5
  },
  rating: {
    type: Number,
    default: 5
  },
  reviewsCount: {
    type: Number,
    default: 0
  },
  watchersCount: {
    type: Number,
    default: 0
  },
  availableStock: {
    type: Number,
    default: 10,
    required: true
  },
  soldCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Create text index for search support
productSchema.index({ title: 'text', description: 'text' });

const Product = mongoose.model('Product', productSchema);

export default Product;
