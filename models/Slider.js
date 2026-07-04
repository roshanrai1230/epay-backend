import mongoose from 'mongoose';

const sliderSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  subtitle: {
    type: String,
    required: true
  },
  badge: {
    type: String,
    default: 'PROMOTION'
  },
  imageUrl: {
    type: String,
    required: true
  },
  btnText: {
    type: String,
    default: 'Shop Now'
  },
  bgColor: {
    type: String,
    default: '#f7f7f7' // Background color hex or Tailwind name
  },
  textColor: {
    type: String,
    default: 'text-slate-900'
  },
  btnColor: {
    type: String,
    default: 'bg-ebay-blue hover:bg-blue-700 text-white'
  },
  badgeColor: {
    type: String,
    default: 'bg-ebay-blue text-white'
  }
}, {
  timestamps: true
});

const Slider = mongoose.model('Slider', sliderSchema);

export default Slider;
