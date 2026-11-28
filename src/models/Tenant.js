import mongoose from 'mongoose';

const tenantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Tenant name is required'],
    trim: true,
  },
  slug: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
  },
  email: {
    type: String,
    required: [true, 'Contact email is required'],
    lowercase: true,
  },
  phone: String,
  address: {
    street: String,
    city: String,
    country: String,
    postalCode: String,
  },
  languages: {
    type: [String],
    enum: ['en', 'it', 'es'],
    default: ['en', 'it', 'es'],
  },
  defaultLanguage: {
    type: String,
    enum: ['en', 'it', 'es'],
    default: 'en',
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, { timestamps: true });

export default mongoose.model('Tenant', tenantSchema);
